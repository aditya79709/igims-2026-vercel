import { z } from "zod";

const paymentId = z.string().regex(/^pay_[a-zA-Z0-9]{1,80}$/);
const paymentEntity = z.object({
  id: paymentId,
  order_id: z.string().regex(/^order_[a-zA-Z0-9]{1,80}$/),
});
const refundEntity = z.object({
  id: z.string().regex(/^rfnd_[a-zA-Z0-9]{1,80}$/),
  payment_id: paymentId,
  status: z.literal("processed"),
  currency: z.string().length(3).optional(),
  amount: z.number().int().positive().safe().optional(),
});
const envelope = z.object({ event: z.string().min(1).max(100) });

/** Run only AFTER verifying the signature of the original, unmodified bytes.
 * Unknown events can be acknowledged without interpreting untrusted entities.
 * Parsed fields are identifiers, never proof of a successful payment.
 */
export function parseRazorpayWebhookPayload(rawBody: string) {
  const value: unknown = JSON.parse(rawBody);
  const { event } = envelope.parse(value);
  if (event === "payment.captured" || event === "payment.failed") {
    return z
      .object({
        event: z.enum(["payment.captured", "payment.failed"]),
        payload: z.object({ payment: z.object({ entity: paymentEntity }) }),
      })
      .parse(value);
  }
  if (event === "refund.processed") {
    return z
      .object({
        event: z.literal("refund.processed"),
        payload: z.object({ refund: z.object({ entity: refundEntity }) }),
      })
      .parse(value);
  }
  return { event };
}
