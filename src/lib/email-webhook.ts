import { Webhook } from "svix";
import { z } from "zod";

const eventTypes = [
  "sent",
  "delivery_delayed",
  "delivered",
  "failed",
  "suppressed",
  "bounced",
  "complained",
] as const;
const receiptSchema = z.object({
  type: z.string(),
  created_at: z.string().datetime({ offset: true }),
  data: z.object({ email_id: z.string().uuid() }),
});

export function verifyEmailReceipt(raw: string, headers: Headers, secret: string) {
  const eventId = headers.get("svix-id") ?? "";
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(eventId)) throw new Error("Invalid event identifier");
  new Webhook(secret).verify(raw, {
    "svix-id": eventId,
    "svix-timestamp": headers.get("svix-timestamp") ?? "",
    "svix-signature": headers.get("svix-signature") ?? "",
  });
  // Svix 2 verifies without parsing/returning JSON. Parse only AFTER verification.
  const verified = JSON.parse(raw) as { type?: string } | null;
  const state = eventTypes.find((type) => `email.${type}` === verified?.type);
  if (!state) return null; // Ignore other correctly signed event subscriptions.
  const event = receiptSchema.parse(verified);
  if (new Date(event.created_at).getTime() > Date.now() + 300_000)
    throw new Error("Future event timestamp");
  return { eventId, messageId: event.data.email_id, state, createdAt: event.created_at };
}

/** Bound streamed input as well as the optional Content-Length header. */
export async function readEmailWebhookBody(request: Request) {
  const maxBytes = 65536;
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > maxBytes))
    throw new Error("body_too_large");
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error("body_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}
