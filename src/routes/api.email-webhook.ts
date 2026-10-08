import { createFileRoute } from "@tanstack/react-router";

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export const Route = createFileRoute("/api/email-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
        if (!secret) return json({ error: "Email receipt verification is not configured." }, 503);
        if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
          return json({ error: "Unsupported content type" }, 415);
        const { readEmailWebhookBody, verifyEmailReceipt } = await import("@/lib/email-webhook");
        let raw: string;
        try {
          raw = await readEmailWebhookBody(request);
        } catch (error) {
          return json(
            { error: "Invalid request body" },
            error instanceof Error && error.message === "body_too_large" ? 413 : 400,
          );
        }
        let receipt;
        try {
          receipt = verifyEmailReceipt(raw, request.headers, secret);
        } catch {
          return json({ error: "Invalid webhook signature or payload" }, 401);
        }
        if (!receipt) return json({ received: true, ignored: true });
        try {
          const { saveEmailReceipt } = await import("@/lib/admin-records.server");
          await saveEmailReceipt(receipt);
          return json({ received: true });
        } catch {
          // Non-2xx requests are retried by Resend; never log the email payload.
          console.error("[Email receipts] Receipt persistence failed");
          return json({ error: "Receipt could not be saved; retry required." }, 503);
        }
      },
    },
  },
});
