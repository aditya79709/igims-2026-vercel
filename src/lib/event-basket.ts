import { eventCatalogue } from "../data/eventCatalogue.ts";

export const EVENT_BASKET_KEY = "cerebrexia.event-basket.v1";
const UPDATE_EVENT = "cerebrexia:event-basket-updated";
const EMPTY = JSON.stringify({ ids: [], changes: {} });
let memorySnapshot = EMPTY;
let memoryOnly = false;
export type EventBasket = { ids: string[]; changes: Record<string, boolean> };
const knownIds = new Set(eventCatalogue.map((event) => event.id));

export function validBasketIds(value: unknown): string[] {
  const selected = new Set(
    Array.isArray(value) ? value.filter((id) => typeof id === "string") : [],
  );
  return eventCatalogue.filter((event) => selected.has(event.id)).map((event) => event.id);
}

export function parseEventBasket(raw: string): EventBasket {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ids: [], changes: {} };
    const value = parsed as Record<string, unknown>;
    const changes: Record<string, boolean> = {};
    if (value.changes && typeof value.changes === "object") {
      for (const [id, selected] of Object.entries(value.changes)) {
        if (knownIds.has(id) && typeof selected === "boolean") changes[id] = selected;
      }
    }
    return { ids: validBasketIds(value.ids), changes };
  } catch {
    return { ids: [], changes: {} };
  }
}

export function applyBasketChanges(ids: string[], changes: EventBasket["changes"]) {
  const next = new Set(validBasketIds(ids));
  for (const [id, selected] of Object.entries(changes)) {
    if (!knownIds.has(id)) continue;
    if (selected) next.add(id);
    else next.delete(id);
  }
  return validBasketIds([...next]);
}

export function getEventBasketSnapshot() {
  if (typeof window === "undefined") return EMPTY;
  if (memoryOnly) return memorySnapshot;
  try {
    return localStorage.getItem(EVENT_BASKET_KEY) ?? EMPTY;
  } catch {
    return memorySnapshot;
  }
}
export const getEmptyEventBasketSnapshot = () => EMPTY;

function writeEventBasket(basket: EventBasket) {
  const raw = JSON.stringify(basket);
  if (raw === getEventBasketSnapshot()) return;
  memorySnapshot = raw;
  try {
    localStorage.setItem(EVENT_BASKET_KEY, raw);
  } catch {
    memoryOnly = true;
    /* Same-tab navigation still works if storage is blocked. */
  }
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function toggleEventBasket(id: string) {
  const current = parseEventBasket(getEventBasketSnapshot());
  if (!knownIds.has(id)) return current;
  const added = !current.ids.includes(id);
  const ids = validBasketIds(
    added ? [...current.ids, id] : current.ids.filter((item) => item !== id),
  );
  // Public catalogue IDs only. Never store prices, identities or payment state.
  const changes = {
    ...current.changes,
    ...Object.fromEntries(ids.map((item) => [item, true])),
    [id]: added,
  };
  const next = { ids, changes };
  writeEventBasket(next);
  return next;
}

export function syncRegistrationEventBasket(ids: string[], expectedSnapshot: string) {
  if (getEventBasketSnapshot() !== expectedSnapshot) return false;
  const current = parseEventBasket(expectedSnapshot);
  const clean = validBasketIds(ids);
  // Acknowledge incoming changes only after registration actually reflects them.
  if (JSON.stringify(applyBasketChanges(clean, current.changes)) !== JSON.stringify(clean))
    return false;
  writeEventBasket({ ids: clean, changes: {} });
  return true;
}

export function subscribeEventBasket(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === EVENT_BASKET_KEY || event.key === null) listener();
  };
  window.addEventListener(UPDATE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(UPDATE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
