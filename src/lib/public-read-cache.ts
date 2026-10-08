/** For non-personal public content only. Shares concurrent reads within one server instance. */
export function createPublicReadCache<T>({
  ttlMs,
  retryMs,
  fallback,
  now = Date.now,
}: {
  ttlMs: number;
  retryMs: number;
  fallback: T;
  now?: () => number;
}) {
  let cached: { value: T; until: number } | undefined;
  let pending: Promise<T> | undefined;
  return (load: () => Promise<T>): Promise<T> => {
    if (cached && now() < cached.until) return Promise.resolve(cached.value);
    if (pending) return pending;
    pending = load()
      .then((value) => {
        cached = { value, until: now() + ttlMs };
        return value;
      })
      .catch(() => {
        cached = { value: fallback, until: now() + retryMs };
        return fallback;
      })
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
}
