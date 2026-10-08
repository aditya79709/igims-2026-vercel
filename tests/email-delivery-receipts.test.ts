import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { Webhook } from "svix";
import { readEmailWebhookBody, verifyEmailReceipt } from "../src/lib/email-webhook.ts";
import { requiresEmailRetryReview } from "../src/lib/email-retry-safety.ts";

// Random throwaway secrets and synthetic IDs only. No network or email delivery.
const secret = `whsec_${randomBytes(32).toString("base64")}`;
function signed(type = "email.delivered", date = new Date()) {
  const id = `msg_${randomUUID().replaceAll("-", "")}`;
  const messageId = randomUUID();
  const body = JSON.stringify({
    type,
    created_at: date.toISOString(),
    data: { email_id: messageId },
  });
  const headers = new Headers({
    "svix-id": id,
    "svix-timestamp": String(Math.floor(date.getTime() / 1000)),
    "svix-signature": new Webhook(secret).sign(id, date, body),
  });
  return { id, messageId, body, headers };
}

test("email receipts require valid signatures, raw payloads and recent timestamps", () => {
  const event = signed();
  const receipt = verifyEmailReceipt(event.body, event.headers, secret);
  assert.equal(receipt?.messageId, event.messageId);
  assert.equal(receipt?.eventId, event.id);
  assert.equal(receipt?.state, "delivered");
  assert.deepEqual(verifyEmailReceipt(event.body, event.headers, secret), receipt);
  assert.throws(() => verifyEmailReceipt(event.body + " ", event.headers, secret));
  assert.throws(() => verifyEmailReceipt(event.body, new Headers(), secret));
  assert.throws(() =>
    verifyEmailReceipt(event.body, event.headers, `whsec_${randomBytes(32).toString("base64")}`),
  );
  for (const delta of [-600_000, 600_000]) {
    const stale = signed("email.delivered", new Date(Date.now() + delta));
    assert.throws(() => verifyEmailReceipt(stale.body, stale.headers, secret));
  }
  const unknown = signed("email.opened");
  assert.equal(verifyEmailReceipt(unknown.body, unknown.headers, secret), null);
});

test("webhook body is bounded even without Content-Length", async () => {
  assert.equal(
    await readEmailWebhookBody(
      new Request("https://example.invalid", { method: "POST", body: "test" }),
    ),
    "test",
  );
  await assert.rejects(
    () =>
      readEmailWebhookBody(
        new Request("https://example.invalid", {
          method: "POST",
          body: "test",
          headers: { "Content-Length": "65537" },
        }),
      ),
    /body_too_large/,
  );
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(65536));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  await assert.rejects(
    () =>
      readEmailWebhookBody(
        new Request("https://example.invalid", {
          method: "POST",
          body,
          duplex: "half",
        } as RequestInit),
      ),
    /body_too_large/,
  );
});

test("uncertain email retries stop before provider idempotency expires", () => {
  const now = Date.now();
  const snapshot = { subject: "Synthetic example" };
  assert.equal(
    requiresEmailRetryReview({ provider_first_attempt_at: null, delivery_payload: null }, now),
    false,
  );
  assert.equal(
    requiresEmailRetryReview({ provider_first_attempt_at: null, delivery_payload: snapshot }, now),
    true,
  );
  for (const hours of [0, 1, 22]) {
    assert.equal(
      requiresEmailRetryReview(
        {
          provider_first_attempt_at: new Date(now - hours * 3600000).toISOString(),
          delivery_payload: snapshot,
        },
        now,
      ),
      false,
    );
  }
  for (const date of [
    new Date(now - 23 * 3600000).toISOString(),
    "invalid",
    new Date(now + 3600000).toISOString(),
  ]) {
    assert.equal(
      requiresEmailRetryReview(
        { provider_first_attempt_at: date, delivery_payload: snapshot },
        now,
      ),
      true,
    );
  }
});

test("isolated Postgres stores email receipts exactly once without changing passes", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create table public.registrations(id text primary key, payment_status text, pass_token text);
      insert into public.registrations values ('synthetic-registration','paid','synthetic-unchanged-token');
      create table public.registration_notification_outbox (
        id text primary key, provider_message_id text, status text not null default 'sent'
      );
      grant usage on schema public to service_role;
      grant select,insert,update on public.registration_notification_outbox to service_role;
    `);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20260906033347_email_delivery_receipts.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const record = (id: string, message: string, state: string, date = "2026-01-01T00:00:00Z") =>
      db.query("select public.record_email_delivery_receipt($1,$2,$3,$4)", [
        id,
        message,
        state,
        date,
      ]);
    const state = async (id: string) =>
      (
        await db.query<{ delivery_state: string; status: string }>(
          "select delivery_state,status from public.registration_notification_outbox where id=$1",
          [id],
        )
      ).rows[0];

    await t.test(
      "duplicates and out-of-order sent/delayed events do not downgrade delivery",
      async () => {
        await db.query(
          "insert into public.registration_notification_outbox(id,provider_message_id) values ('one','message-one')",
        );
        await record("event-one", "message-one", "delivered");
        await record("event-one", "message-one", "delivered");
        assert.equal(
          (
            await db.query<{ count: number }>(
              "select count(*)::int as count from public.email_delivery_receipts",
            )
          ).rows[0].count,
          1,
        );
        await record("event-later", "message-one", "sent", "2026-01-02T00:00:00Z");
        await record("event-delayed", "message-one", "delivery_delayed");
        assert.equal((await state("one")).delivery_state, "delivered");
      },
    );
    await t.test(
      "receipts arriving before the sender stores its provider ID are reconciled",
      async () => {
        await db.exec("insert into public.registration_notification_outbox(id) values ('late')");
        await record("event-early", "message-late", "delivered");
        assert.equal((await state("late")).delivery_state, "untracked");
        await db.exec(
          "update public.registration_notification_outbox set provider_message_id='message-late' where id='late'",
        );
        assert.equal((await state("late")).delivery_state, "delivered");
        await record("event-before-insert", "message-insert", "delivered");
        await db.exec(
          "insert into public.registration_notification_outbox(id,provider_message_id) values ('insert','message-insert')",
        );
        assert.equal((await state("insert")).delivery_state, "delivered");
      },
    );
    await t.test(
      "bounces and complaints stay visible without retrying email or changing payment",
      async () => {
        await record("event-bounce", "message-one", "bounced");
        await record("event-replayed-delivery", "message-one", "delivered", "2026-01-03T00:00:00Z");
        assert.equal((await state("one")).delivery_state, "bounced");
        await record("event-spam", "message-one", "complained");
        assert.equal((await state("one")).delivery_state, "complained");
        assert.equal((await state("one")).status, "sent");
        assert.deepEqual((await db.query("select * from public.registrations")).rows, [
          {
            id: "synthetic-registration",
            payment_status: "paid",
            pass_token: "synthetic-unchanged-token",
          },
        ]);
      },
    );
    await t.test(
      "anonymous and delegate roles cannot read or forge provider receipts",
      async () => {
        for (const role of ["anon", "authenticated"]) {
          await db.exec(`set role ${role}`);
          try {
            await assert.rejects(
              () => record("forged", "message-one", "delivered"),
              /permission denied/,
            );
            await assert.rejects(
              () => db.query("select * from public.email_delivery_receipts"),
              /permission denied/,
            );
            await assert.rejects(
              () => db.query("select public.sync_email_delivery_receipt('message-one')"),
              /permission denied/,
            );
          } finally {
            await db.exec("reset role");
          }
        }
        await db.exec("set role service_role");
        try {
          await record("server-event", "message-server", "sent");
        } finally {
          await db.exec("reset role");
        }
      },
    );
    await t.test("unsupported event states and future event dates fail closed", async () => {
      await assert.rejects(
        () => record("invalid-state", "message-one", "paid"),
        /check constraint/,
      );
      await assert.rejects(
        () => record("invalid-time", "message-one", "delivered", "2099-01-01"),
        /invalid_delivery_timestamp/,
      );
      assert.equal(
        (
          await db.query<{ count: number }>(
            "select count(*)::int as count from public.email_delivery_receipts where event_id in ('invalid-state','invalid-time')",
          )
        ).rows[0].count,
        0,
      );
    });
  } finally {
    await db.close();
  }
});
