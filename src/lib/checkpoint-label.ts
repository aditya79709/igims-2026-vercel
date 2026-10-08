/** Presentation only. Never use a display label to authorise or consume an entry. */
export function checkpointLabel(eventKey: string | undefined, fallback: string): string {
  const days: Record<string, string> = {
    "day:2026-12-18": "Day 1 · 18 December",
    "day:2026-12-19": "Day 2 · 19 December",
    "day:2026-12-20": "Day 3 · 20 December",
  };
  return days[eventKey ?? ""] ?? fallback;
}
