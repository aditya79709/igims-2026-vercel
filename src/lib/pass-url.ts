/** Stable across email, PDFs and phones; never encode a local development host. */
export const PASS_ORIGIN = "https://www.cognitoresources.in.net";
export function canonicalPassUrl(token: string) {
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(token)) throw new Error("Invalid pass reference.");
  return `${PASS_ORIGIN}/pass/${token}`;
}
/** Opaque backend-issued UUID, not a public/predictable registration number. */
export function parsePassQr(value: string): string | null {
  if (typeof value !== "string" || value.length > 256) return null;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (uuid.test(value)) return value.toLowerCase();
  try {
    const url = new URL(value);
    if (url.origin !== PASS_ORIGIN || url.search || url.hash || url.username || url.password)
      return null;
    const token = url.pathname.match(/^\/pass\/([^/]+)$/)?.[1];
    return token && uuid.test(token) ? token.toLowerCase() : null;
  } catch {
    return null;
  }
}
