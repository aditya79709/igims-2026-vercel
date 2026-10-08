import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";
import * as registrationConfiguration from "../src/config/delegate-registration.ts";
import * as catalogue from "../src/data/eventCatalogue.ts";
import * as phone from "../src/lib/participant-phone.ts";

// Execute the real server code with synthetic, deterministic adapters only.
// Each read returns a snapshot; beforeWrite models another request committing
// between that read and the conditional database update.
async function fixture() {
  const row: Record<string, unknown> = {
    id: crypto.randomUUID(),
    user_id: crypto.randomUUID(),
    booking_intent_id: crypto.randomUUID(),
    delegate_id: "CRB26-ABC123",
    fest_edition: "2026",
    full_name: "Synthetic Delegate",
    email: "synthetic@example.invalid",
    phone: "+919000000000",
    college: "Synthetic College",
    registration_type: registrationConfiguration.DELEGATE_REGISTRATION_TYPE,
    delegate_pass_included: true,
    selected_events: [],
    amount_due: 1199,
    discount_amount: 0,
    promo_code: null,
    coupon_id: null,
    payment_method: "razorpay",
    payment_status: "pending",
    razorpay_order_id: null,
    razorpay_payment_id: null,
    payment_attempt_id: null,
    payment_attempt_started_at: null,
    paid_at: null,
    pass_token: crypto.randomUUID(),
    updated_at: "2026-10-01T00:00:00.000Z",
  };
  let beforeWrite: (() => void) | undefined;
  let updates = 0;
  let providerOrders = 0;
  let notifications = 0;
  const database = {
    from: (table: string) => {
      assert.equal(table, "registrations");
      const filters: Array<() => boolean> = [];
      let values: Record<string, unknown> | undefined;
      const query = {
        select: () => query,
        update: (value: Record<string, unknown>) => {
          values = value;
          return query;
        },
        eq: (column: string, value: unknown) => {
          filters.push(() => row[column] === value);
          return query;
        },
        is: (column: string, value: unknown) => query.eq(column, value),
        in: (column: string, values: unknown[]) => {
          filters.push(() => values.includes(row[column]));
          return query;
        },
        maybeSingle: async () => {
          if (values && beforeWrite) {
            const concurrentWrite = beforeWrite;
            beforeWrite = undefined;
            concurrentWrite();
          }
          if (!filters.every((matches) => matches())) return { data: null, error: null };
          if (values) {
            updates++;
            Object.assign(row, values, { updated_at: "2026-10-01T00:00:01.000Z" });
          }
          return { data: structuredClone(row), error: null };
        },
      };
      return query;
    },
  };
  const adapters: Record<string, unknown> = {
    "node:crypto": crypto,
    zod: { z },
    "@/config/delegate-registration": registrationConfiguration,
    "@/data/eventCatalogue": catalogue,
    "@/lib/participant-phone": phone,
    "@/lib/turnstile.server": {},
    "@/integrations/supabase/auth-middleware": { requireSupabaseAuth: {} },
    "@/integrations/supabase/client.server": { supabaseAdmin: database },
    "@/lib/registration-notifications.server": {
      prepareAndDispatchRegistrationNotifications: async () => notifications++,
    },
    "@tanstack/react-start": {
      createServerFn: () => {
        const chain = {
          middleware: () => chain,
          validator: () => chain,
          handler: (handler: unknown) => handler,
        };
        return chain;
      },
    },
    "@tanstack/react-start/server": {},
    "@/lib/razorpay.server": {
      razorpayConfiguration: () => ({
        checkoutConfigured: true,
        keyId: "rzp_live_synthetic",
        testMode: false,
      }),
      createRazorpayOrder: async () => {
        providerOrders++;
        return { id: "order_synthetic" };
      },
    },
  };
  const load = async (path: string, extra = "") => {
    const code = transpileModule(
      await readFile(new URL("../src/" + path, import.meta.url), "utf8"),
      { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 } },
    ).outputText;
    const exports: Record<string, unknown> = {};
    return new Function("exports", "require", "process", code + extra)(
      exports,
      (name: string) => {
        if (!(name in adapters)) throw new Error("Unexpected test dependency " + name);
        return adapters[name];
      },
      {
        env: {
          RAZORPAY_KEY_ID: "rzp_live_synthetic",
          RAZORPAY_KEY_SECRET: "synthetic-secret",
          RAZORPAY_WEBHOOK_SECRET: "synthetic-webhook-secret",
        },
      },
    );
  };
  adapters["@/lib/registration-event-snapshots"] = await load(
    "lib/registration-event-snapshots.ts",
    "\nreturn exports;",
  );
  const registration = await load(
    "lib/payment.functions.ts",
    "\nreturn { findOrCreateRegistration, ensureRazorpayOrder };",
  );
  const payment = await load("lib/razorpay.server.ts", "\nreturn exports;");
  return {
    row,
    registration,
    payment,
    counts: () => ({ updates, providerOrders, notifications }),
    race: (write: () => void) => (beforeWrite = write),
  };
}

test("a stale draft cannot detach a concurrently linked payment order", async () => {
  const f = await fixture();
  const snapshots = [
    { id: catalogue.eventCatalogue[0].id, name: "Synthetic Event", category: "Test", fee: 199 },
  ];
  f.race(() => {
    f.row.razorpay_order_id = "order_concurrent";
    f.row.updated_at = "2026-10-01T00:00:02.000Z";
  });
  await assert.rejects(
    f.registration.findOrCreateRegistration(
      { id: f.row.user_id, email: f.row.email, full_name: f.row.full_name, college: f.row.college },
      "synthetic-fingerprint",
      {
        phone: f.row.phone,
        delegatePassIncluded: true,
        registrationType: registrationConfiguration.DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
        selectedEvents: snapshots,
        subtotal: 1398,
      },
      f.row.booking_intent_id,
    ),
    /choices changed|price is already locked/,
  );
  assert.equal(f.row.razorpay_order_id, "order_concurrent");
  assert.equal(f.row.amount_due, 1199);
  assert.deepEqual(f.row.selected_events, []);
  assert.equal(f.counts().updates, 0);
});

test("payment activation cannot settle an order replaced after verification", async () => {
  const f = await fixture();
  f.row.razorpay_order_id = "order_original";
  f.race(() => (f.row.razorpay_order_id = "order_replaced"));
  await assert.rejects(
    f.payment.markRegistrationPaymentPaid(
      f.row.delegate_id,
      "order_original",
      "pay_original",
      f.row.user_id,
    ),
    /could not be activated/,
  );
  assert.equal(f.row.payment_status, "pending");
  assert.equal(f.row.razorpay_payment_id, null);
  assert.equal(f.counts().notifications, 0);
});

test("order preparation cannot charge a quote changed after its read", async () => {
  const f = await fixture();
  const stale = structuredClone(f.row);
  f.race(() => {
    f.row.amount_due = 1398;
    f.row.updated_at = "2026-10-01T00:00:02.000Z";
  });
  const checkout = await f.registration.ensureRazorpayOrder(stale);
  assert.equal(checkout.configured, false);
  assert.equal(f.counts().providerOrders, 0);
  assert.equal(f.row.razorpay_order_id, null);
});

test("unchanged order preparation creates one linked checkout", async () => {
  const f = await fixture();
  const checkout = await f.registration.ensureRazorpayOrder(structuredClone(f.row));
  assert.equal(checkout.configured, true);
  assert.equal(checkout.orderId, "order_synthetic");
  assert.equal(checkout.amount, 119900);
  assert.equal(f.counts().providerOrders, 1);
  assert.equal(f.row.payment_attempt_id, null);
});

test("duplicate payment activation remains idempotent and refunds cannot reactivate", async () => {
  const f = await fixture();
  f.row.razorpay_order_id = "order_original";
  const settle = () =>
    f.payment.markRegistrationPaymentPaid(
      f.row.delegate_id,
      "order_original",
      "pay_original",
      f.row.user_id,
    );
  assert.deepEqual(await settle(), { passToken: f.row.pass_token, testMode: false });
  assert.deepEqual(await settle(), { passToken: f.row.pass_token, testMode: false });
  assert.equal(f.counts().updates, 1);
  f.row.payment_status = "refunded";
  await assert.rejects(settle(), /cannot be reactivated/);
  assert.equal(f.row.payment_status, "refunded");
  assert.equal(f.counts().updates, 1);
});

test("payment signatures and captured amounts are bound to the exact provider order", async () => {
  const f = await fixture();
  const order = {
    id: "order_original",
    amount: 119900,
    currency: "INR",
    status: "created",
    amount_paid: 0,
  };
  const payment = {
    id: "pay_original",
    order_id: order.id,
    amount: order.amount,
    currency: "INR",
    captured: true,
    status: "captured",
  };
  const signature = crypto
    .createHmac("sha256", "synthetic-secret")
    .update(`${order.id}|${payment.id}`)
    .digest("hex");
  assert.equal(f.payment.verifyCheckoutSignature(order.id, payment.id, signature), true);
  for (const invalid of ["", "z".repeat(64), "0".repeat(64), signature.slice(1)]) {
    assert.equal(f.payment.verifyCheckoutSignature(order.id, payment.id, invalid), false);
  }
  assert.equal(f.payment.verifyCheckoutSignature("order_other", payment.id, signature), false);
  assert.equal(
    f.payment.verifyPaymentAgainstOrder(payment, order),
    true,
    "a separately fetched captured payment is authoritative while order status lags",
  );
  for (const changed of [
    { order_id: "order_other" },
    { amount: 119899 },
    { currency: "USD" },
    { captured: false },
    { status: "authorized" },
  ]) {
    assert.equal(f.payment.verifyPaymentAgainstOrder({ ...payment, ...changed }, order), false);
  }
  const body = JSON.stringify({ event: "payment.captured" });
  const webhookSignature = crypto
    .createHmac("sha256", "synthetic-webhook-secret")
    .update(body)
    .digest("hex");
  assert.equal(f.payment.verifyWebhookSignature(body, webhookSignature), true);
  assert.equal(f.payment.verifyWebhookSignature(body + " ", webhookSignature), false);
  const paidOrder = { ...order, status: "paid", amount_paid: order.amount };
  assert.equal(
    f.payment.verifyRefundedPaymentAgainstOrder(
      { ...payment, status: "refunded", refund_status: "full" },
      paidOrder,
    ),
    true,
  );
  assert.equal(
    f.payment.verifyRefundedPaymentAgainstOrder(
      { ...payment, refund_status: "partial", amount_refunded: 100 },
      paidOrder,
    ),
    false,
  );
});
