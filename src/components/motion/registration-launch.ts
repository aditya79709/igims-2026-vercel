export type RegistrationLaunch = { x: number; y: number; capturedAt: number };

export const REGISTRATION_LAUNCH_EVENT = "cerebrexia:registration-entrance";
const STORAGE_KEY = "cerebrexia-registration-launch-origin";
let pendingLaunch: RegistrationLaunch | null = null;

// Capture only deliberate, same-tab registration links—not form submissions,
// payment controls, modified clicks, or another website's URLs.
export function captureRegistrationLaunch(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const link =
    event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin || url.pathname !== "/register") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = link.getBoundingClientRect();
  pendingLaunch = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    capturedAt: Date.now(),
  };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pendingLaunch));
  } catch {
    /* In-memory fallback for private browsing. */
  }
  window.dispatchEvent(new Event(REGISTRATION_LAUNCH_EVENT));
}

export function consumeRegistrationLaunch(): RegistrationLaunch | null {
  let launch: unknown = pendingLaunch;
  pendingLaunch = null;
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    if (!launch && saved) launch = JSON.parse(saved);
  } catch {
    /* Animation storage must never block registration. */
  }
  if (!launch || typeof launch !== "object") return null;
  const value = launch as RegistrationLaunch;
  const age = Date.now() - value.capturedAt;
  return Number.isFinite(value.x) &&
    Number.isFinite(value.y) &&
    Number.isFinite(age) &&
    age >= 0 &&
    age < 12_000
    ? value
    : null;
}
