import assert from "node:assert/strict";
import test from "node:test";
import { parseRazorpayWebhookPayload } from "../src/lib/razorpay-webhook-payload.ts";

test("malformed payment webhooks fail validation before ledger or provider calls", () => {
  for (const value of [
    null,
    [],
    true,
    {},
    { event: 42 },
    { event: "" },
    { event: "payment.captured" },
    {
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_test", order_id: "../../orders" } } },
    },
    {
      event: "refund.processed",
      payload: {
        refund: { entity: { id: "rfnd_test", payment_id: "pay_test", status: "pending" } },
      },
    },
  ])
    assert.throws(() => parseRazorpayWebhookPayload(JSON.stringify(value)));
  assert.throws(() => parseRazorpayWebhookPayload("invalid JSON"));
});

test("supported webhook envelopes accept valid identifiers but strip unnecessary private data", () => {
  for (const event of ["payment.captured", "payment.failed"]) {
    assert.deepEqual(
      parseRazorpayWebhookPayload(
        JSON.stringify({
          event,
          account_id: "private-account",
          payload: {
            payment: {
              entity: { id: "pay_test", order_id: "order_test", email: "private@example.invalid" },
            },
          },
        }),
      ),
      { event, payload: { payment: { entity: { id: "pay_test", order_id: "order_test" } } } },
    );
  }
  assert.deepEqual(
    parseRazorpayWebhookPayload(
      JSON.stringify({
        event: "refund.processed",
        payload: {
          refund: {
            entity: {
              id: "rfnd_test",
              payment_id: "pay_test",
              status: "processed",
              amount: 119900,
              currency: "INR",
            },
          },
        },
      }),
    ),
    {
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_test",
            payment_id: "pay_test",
            status: "processed",
            amount: 119900,
            currency: "INR",
          },
        },
      },
    },
  );
  assert.deepEqual(parseRazorpayWebhookPayload('{"event":"future.event","payload":null}'), {
    event: "future.event",
  });
});
