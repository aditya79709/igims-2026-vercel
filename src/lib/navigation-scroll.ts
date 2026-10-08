/** Accumulate genuine direction changes; ignore finger jitter and elastic overscroll. */
export type NavigationScrollState = { anchor: number; hidden: boolean; scrolled: boolean };
export function nextNavigationScroll(
  state: NavigationScrollState,
  scrollY: number,
  maxY: number,
): NavigationScrollState {
  const y = Math.min(Math.max(0, maxY), Math.max(0, scrollY));
  const distance = y - state.anchor;
  const scrolled = y > (state.scrolled ? 32 : 64);
  if (y < 120) return { anchor: y, hidden: false, scrolled };
  if (distance >= 24) return { anchor: y, hidden: true, scrolled };
  if (distance <= -10) return { anchor: y, hidden: false, scrolled };
  return { ...state, scrolled };
}
