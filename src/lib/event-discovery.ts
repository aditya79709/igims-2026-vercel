import { eventCatalogue, eventCategories } from "../data/eventCatalogue.ts";

export const EVENT_PAGE_SIZE = 12;

export type EventDiscoverySearch = {
  category?: (typeof eventCategories)[number];
  q?: string;
  event?: string;
  limit?: number;
};

/** Public catalogue state only: never accept prices or basket state from a URL. */
export function validateEventDiscoverySearch(search: Record<string, unknown>): EventDiscoverySearch {
  const category = eventCategories.find((value) => value === search.category);
  const event = eventCatalogue.find((value) => value.id === search.event)?.id;
  const q = typeof search.q === "string" ? search.q.slice(0, 120) : undefined;
  const rawLimit = typeof search.limit === "number" || typeof search.limit === "string"
    ? Number(search.limit)
    : NaN;
  const limit = Number.isInteger(rawLimit) && rawLimit > EVENT_PAGE_SIZE
    ? Math.min(rawLimit, eventCatalogue.length)
    : undefined;
  return {
    ...(category ? { category } : {}),
    ...(q ? { q } : {}),
    ...(event ? { event } : {}),
    ...(limit ? { limit } : {}),
  };
}

export function discoverEvents(search: EventDiscoverySearch) {
  const query = (search.q ?? "").trim().toLowerCase();
  const matches = eventCatalogue.filter((event) =>
    (!search.category || event.category === search.category) &&
    (!query || `${event.name} ${event.description}`.toLowerCase().includes(query)),
  );
  return {
    matches,
    visible: matches.slice(0, search.limit ?? EVENT_PAGE_SIZE),
  };
}

export function programmeDestination(title: string):
  | { to: "/pronites" }
  | { to: "/events"; search: EventDiscoverySearch; hash: string } {
  if (title === "Pronites") return { to: "/pronites" };
  const category = eventCategories.find((value) => value === (title === "Informals" ? "Informal" : title));
  return {
    to: "/events",
    search: title === "Workshops" ? { q: "workshop" } : { category },
    hash: "event-catalogue",
  };
}
