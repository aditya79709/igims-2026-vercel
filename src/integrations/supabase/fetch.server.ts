const DATABASE_REQUEST_TIMEOUT_MS = 10_000;

/** A bound on each database/auth request, including reading its response body.
 * Never retry here: a timed-out write may already have committed in Postgres.
 * Booking intents, payment state transitions and outbox keys handle recovery.
 */
export function createSupabaseFetch(
  supabaseKey: string,
  transport: typeof fetch = fetch,
  timeoutMs = DATABASE_REQUEST_TIMEOUT_MS,
): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : undefined;
    const headers = new Headers(request?.headers);
    new Headers(init?.headers).forEach((value, key) => headers.set(key, value));

    // Opaque API keys belong in apikey, never in the bearer JWT slot. Preserve
    // the signed user's Authorization header on RLS-scoped clients.
    if (
      (supabaseKey.startsWith("sb_publishable_") || supabaseKey.startsWith("sb_secret_")) &&
      headers.get("Authorization") === `Bearer ${supabaseKey}`
    ) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);

    const callerSignal = init?.signal ?? request?.signal;
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = callerSignal ? AbortSignal.any([callerSignal, timeout]) : timeout;
    try {
      return await transport(input, { ...init, headers, signal });
    } catch (error) {
      // PostgREST recognizes AbortError, but treats native TimeoutError as a
      // retryable network failure. Preserve the deadline instead of starting
      // another full request on an already-stalled service.
      if (signal.aborted) throw new DOMException("Database request was aborted.", "AbortError");
      throw error;
    }
  };
}
