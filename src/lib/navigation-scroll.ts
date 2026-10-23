/** Ignore small reversals and elastic overscroll; reveal immediately near the top. */
export type NavigationScrollState = { anchor: number; hidden: boolean; scrolled: boolean };
export function nextNavigationScroll(
  state: NavigationScrollState,
  scrollY: number,
  maxY: number,
): NavigationScrollState {
  const y = Math.min(Math.max(0, maxY), Math.max(0, scrollY));
  const scrolled = y > (state.scrolled ? 32 : 64);
  if (y <= 96) return { anchor: y, hidden: false, scrolled };
  const delta = y - state.anchor;
  const hidden = delta > 16 ? true : delta < -12 ? false : state.hidden;
  // Track the turning point so slow, deliberate scrolling also crosses the threshold.
  const anchor = hidden !== state.hidden ? y : hidden ? Math.max(y, state.anchor) : Math.min(y, state.anchor);
  return { anchor, hidden, scrolled };
}
