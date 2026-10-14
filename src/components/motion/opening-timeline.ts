export const OPENING_DURATION_MS = 3_200;
export const OPENING_HANDOFF_MS = 480;
export const OPENING_REVEAL_AT_MS = OPENING_DURATION_MS - OPENING_HANDOFF_MS;

export type OpeningPhase = "pending" | "playing" | "revealing" | "ready";

/** Sequence progress, not a claim about network/download completion. */
export function openingProgress(elapsed: number) {
  return Math.floor(Math.min(1, Math.max(0, elapsed / OPENING_DURATION_MS)) * 100);
}
