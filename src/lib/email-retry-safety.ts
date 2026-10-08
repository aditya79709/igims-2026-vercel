// Resend retains idempotency keys for 24 hours. Leave a one-hour safety margin.
const SAFE_RETRY_WINDOW_MS = 23 * 60 * 60 * 1000;
export const EMAIL_REVIEW_REQUIRED =
  "Manual review required: verify this attempt in Resend before intentionally resending. Automatic retry cannot guarantee deduplication beyond the provider's retention window.";

export function requiresEmailRetryReview(
  job: {
    provider_first_attempt_at: string | null;
    delivery_payload: unknown;
  },
  now = Date.now(),
) {
  if (!job.provider_first_attempt_at) {
    // Legacy snapshots have no durable timestamp proving when a send was tried.
    return Boolean(job.delivery_payload);
  }
  const attempted = new Date(job.provider_first_attempt_at).getTime();
  return !Number.isFinite(attempted) || attempted > now || now - attempted >= SAFE_RETRY_WINDOW_MS;
}
