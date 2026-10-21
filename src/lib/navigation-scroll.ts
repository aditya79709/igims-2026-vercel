/** Keep navigation pinned; preserve scrolled-glass hysteresis and overscroll clamping. */
export type NavigationScrollState = { anchor: number; hidden: boolean; scrolled: boolean };
export function nextNavigationScroll(
  state: NavigationScrollState,
  scrollY: number,
  maxY: number,
): NavigationScrollState {
  const y = Math.min(Math.max(0, maxY), Math.max(0, scrollY));
  const scrolled = y > (state.scrolled ? 32 : 64);
  return { anchor: y, hidden: false, scrolled };
}
