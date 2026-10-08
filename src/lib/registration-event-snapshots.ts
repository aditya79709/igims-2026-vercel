import { eventCatalogue, eventParticipationFee, type CatalogueEvent } from "@/data/eventCatalogue";

export type RegistrationEventSnapshot = {
  id: string;
  name: string;
  category: string;
  fee: number;
};

const catalogueById = new Map(eventCatalogue.map((event) => [event.id, event]));

export function eventSnapshot(event: CatalogueEvent): RegistrationEventSnapshot {
  return {
    id: event.id,
    name: event.name,
    category: event.category,
    fee: eventParticipationFee(event),
  };
}

export function eventSnapshotsForIds(ids: readonly string[]) {
  return ids
    .map((id) => catalogueById.get(id))
    .filter((event): event is CatalogueEvent => Boolean(event))
    .map(eventSnapshot);
}

export function parseRegistrationEventSnapshots(value: unknown): RegistrationEventSnapshot[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const snapshots: RegistrationEventSnapshot[] = [];
  for (const item of value) {
    let snapshot: RegistrationEventSnapshot | null = null;
    if (typeof item === "string") {
      const event = catalogueById.get(item);
      snapshot = event ? eventSnapshot(event) : null;
    } else if (item && typeof item === "object" && !Array.isArray(item)) {
      const candidate = item as Record<string, unknown>;
      const id = typeof candidate.id === "string" ? candidate.id : "";
      const event = catalogueById.get(id);
      if (event) {
        const storedFee = candidate.fee;
        snapshot = {
          id,
          name:
            typeof candidate.name === "string" && candidate.name.trim()
              ? candidate.name.trim().slice(0, 200)
              : event.name,
          category:
            typeof candidate.category === "string" && candidate.category.trim()
              ? candidate.category.trim().slice(0, 80)
              : event.category,
          fee: storedFee === 199 || storedFee === 299 ? storedFee : eventParticipationFee(event),
        };
      }
    }

    if (snapshot && !seen.has(snapshot.id)) {
      seen.add(snapshot.id);
      snapshots.push(snapshot);
    }
  }
  return snapshots;
}

export function registrationSubtotal(amountDue: number, discountAmount: number) {
  return Math.max(0, amountDue) + Math.max(0, discountAmount);
}
