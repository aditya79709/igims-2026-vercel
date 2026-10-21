export const OPENING_SEEN_KEY = "cerebrexia:entrance-seen";

// Runs in <head>, before the browser can paint the server-rendered homepage.
// Without JavaScript the dialog stays closed and the page stays readable.
export const openingBootstrap = `(() => {
  if (location.pathname !== '/') return;
  const root = document.documentElement;
  let seen = false;
  try { seen = !!sessionStorage.getItem(${JSON.stringify(OPENING_SEEN_KEY)}); } catch {}
  const preview = ${Boolean(import.meta.env?.DEV)} && new URLSearchParams(location.search).get('entrance') === 'preview';
  if (location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches || (seen && !preview)) {
    root.dataset.openingBoot = 'skip';
    return;
  }
  root.dataset.openingBoot = 'pending';
  // A failed client bundle must never leave a cover over a usable SSR page.
  setTimeout(() => {
    if (root.dataset.openingBoot === 'pending') root.dataset.openingBoot = 'expired';
  }, 6000);
})();`;
