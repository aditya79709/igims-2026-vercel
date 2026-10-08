import { createHash, randomUUID } from "node:crypto";

import { createFileRoute } from "@tanstack/react-router";
import { parseRazorpayWebhookPayload } from "@/lib/razorpay-webhook-payload";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string } };
    refund?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
        payment_id?: string;
        status?: string;
      };
    };
  };
};

const MAX_WEBHOOK_BYTES = 1024 * 1024;

async function readWebhookBody(request: Request) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength) {
    const parsedLength = Number(declaredLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) {
      throw new Error("invalid_length");
    }
    if (parsedLength > MAX_WEBHOOK_BYTES) throw new Error("body_too_large");
  }

  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > MAX_WEBHOOK_BYTES) {
      await reader.cancel();
      throw new Error("body_too_large");
    }
    chunks.push(value);
  }

  const body = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(body);
}

function json(payload: Record<string, unknown>, status = 200) {
  return Response.json(payload, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export const Route = createFileRoute("/api/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
        if (!contentType.startsWith("application/json")) {
          return json({ error: "Unsupported content type" }, 415);
        }
        let rawBody: string;
        try {
          rawBody = await readWebhookBody(request);
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error && error.message === "body_too_large"
                  ? "Payload too large"
                  : "Invalid body",
            },
            error instanceof Error && error.message === "body_too_large" ? 413 : 400,
          );
        }
        const signature = request.headers.get("x-razorpay-signature") ?? "";
        const {
          fetchRazorpayOrder,
          fetchRazorpayPayment,
          markRegistrationPaymentFailed,
          markRegistrationPaymentPaid,
          markRegistrationPaymentRefunded,
          verifyOrderAgainstRegistration,
          verifyPaymentAgainstOrder,
          verifyRefundedPaymentAgainstOrder,
          verifyWebhookSignature,
        } = await import("@/lib/razorpay.server");

        if (!verifyWebhookSignature(rawBody, signature)) {
          return json({ error: "Invalid signature" }, 401);
        }

        let payload: RazorpayWebhookPayload;
        try {
          payload = parseRazorpayWebhookPayload(rawBody);
        } catch {
          return json({ error: "Invalid webhook payload" }, 400);
        }

        const payloadHash = createHash("sha256").update(rawBody).digest("hex");
        const providerEventId = request.headers.get("x-razorpay-event-id")?.trim();
        const eventKey =
          providerEventId && providerEventId.length >= 8 && providerEventId.length <= 200
            ? providerEventId
            : payloadHash;
        const eventType = payload.event?.slice(0, 100) || "unknown";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let processingToken = randomUUID();

        const { data: ledger, error: ledgerError } = await supabaseAdmin
          .from("payment_webhook_events")
          .insert({
            provider: "razorpay",
            event_key: eventKey,
            payload_hash: payloadHash,
            event_type: eventType,
            status: "processing",
            error_message: null,
            processing_token: processingToken,
          })
          .select("id, status")
          .single();

        let ledgerId = ledger?.id;
        if (ledgerError?.code === "23505") {
          const { data: duplicate } = await supabaseAdmin
            .from("payment_webhook_events")
            .select("id, status, updated_at")
            .eq("provider", "razorpay")
            .eq("payload_hash", payloadHash)
            .maybeSingle();
          if (!duplicate) return json({ error: "Webhook replay state unavailable" }, 500);
          if (duplicate.status === "processed") {
            return json({ received: true, duplicate: true });
          }
          if (duplicate.status === "processing") {
            const staleBefore = new Date(Date.now() - 2 * 60 * 1000).toISOString();
            const reclaimedToken = randomUUID();
            const { data: reclaimed, error: reclaimError } = await supabaseAdmin
              .from("payment_webhook_events")
              .update({
                error_message: null,
                processed_at: null,
                processing_token: reclaimedToken,
              })
              .eq("id", duplicate.id)
              .eq("status", "processing")
              .eq("updated_at", duplicate.updated_at)
              .lt("updated_at", staleBefore)
              .select("id")
              .maybeSingle();
            if (reclaimError) return json({ error: "Webhook retry unavailable" }, 500);
            if (!reclaimed) return json({ error: "Webhook is already processing" }, 409);
            ledgerId = reclaimed.id;
            processingToken = reclaimedToken;
          }
          if (duplicate.status === "failed") {
            const reclaimedToken = randomUUID();
            const { data: reclaimed, error: reclaimError } = await supabaseAdmin
              .from("payment_webhook_events")
              .update({
                status: "processing",
                error_message: null,
                processed_at: null,
                processing_token: reclaimedToken,
              })
              .eq("id", duplicate.id)
              .eq("status", "failed")
              .select("id")
              .maybeSingle();
            if (reclaimError || !reclaimed) {
              return json({ error: "Webhook retry unavailable" }, 500);
            }
            ledgerId = reclaimed.id;
            processingToken = reclaimedToken;
          }
        } else if (ledgerError || !ledgerId) {
          console.error("[Razorpay webhook] Unable to create replay record", ledgerError);
          return json({ error: "Webhook could not be recorded" }, 500);
        }

        try {
          if (payload.event === "payment.captured" || payload.event === "payment.failed") {
            const orderId = payload.payload?.payment?.entity?.order_id;
            const paymentId = payload.payload?.payment?.entity?.id;
            if (!orderId) throw new Error("Webhook did not include an order ID.");

            const order = await fetchRazorpayOrder(orderId);
            if (!order.receipt) throw new Error("Razorpay order did not include a receipt.");
            const match = await verifyOrderAgainstRegistration(order);
            if (!match.ok) throw new Error("Razorpay order does not match a registration.");

            if (payload.event === "payment.captured") {
              if (!paymentId) throw new Error("Webhook did not include a payment ID.");
              const payment = await fetchRazorpayPayment(paymentId);
              if (!verifyPaymentAgainstOrder(payment, order)) {
                throw new Error(
                  "Razorpay payment is not fully captured or does not match the order.",
                );
              }
              await markRegistrationPaymentPaid(order.receipt, order.id, payment.id);
            } else {
              await markRegistrationPaymentFailed(order.id);
            }
          } else if (payload.event === "refund.processed") {
            const refund = payload.payload?.refund?.entity;
            if (
              !refund?.id?.startsWith("rfnd_") ||
              !refund.payment_id?.startsWith("pay_") ||
              refund.status !== "processed"
            ) {
              throw new Error("Processed refund webhook is missing verified refund details.");
            }

            const payment = await fetchRazorpayPayment(refund.payment_id);
            if (
              payment.id !== refund.payment_id ||
              payment.currency !== "INR" ||
              (refund.currency && refund.currency !== "INR")
            ) {
              throw new Error("Razorpay refund does not match the original INR payment.");
            }
            const order = await fetchRazorpayOrder(payment.order_id);
            const match = await verifyOrderAgainstRegistration(order, order.receipt, undefined, {
              allowRefunded: true,
            });
            if (!match.ok || !verifyRefundedPaymentAgainstOrder(payment, order)) {
              throw new Error("Refunded payment does not match a Delegate Registration.");
            }
            await markRegistrationPaymentRefunded(payment);
          }

          const { data: completed, error } = await supabaseAdmin
            .from("payment_webhook_events")
            .update({
              status: "processed",
              processed_at: new Date().toISOString(),
              error_message: null,
            })
            .eq("id", ledgerId!)
            .eq("status", "processing")
            .eq("processing_token", processingToken)
            .select("id")
            .maybeSingle();
          if (error || !completed) throw new Error("Webhook completion could not be recorded.");
          return json({ received: true });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Webhook processing failed.";
          console.error("[Razorpay webhook] Processing failed", error);
          await supabaseAdmin
            .from("payment_webhook_events")
            .update({
              status: "failed",
              error_message: message.slice(0, 500),
              processed_at: new Date().toISOString(),
            })
            .eq("id", ledgerId!)
            .eq("status", "processing")
            .eq("processing_token", processingToken);
          return json({ error: "Processing failed" }, 500);
        }
      },
    },
  },
});
