/** Server-authoritative price for one personalised three-day Delegate Pass. */
export const DELEGATE_REGISTRATION_FEE_INR: number | null = 1199;

export const CEREBREXIA_FEST_EDITION = "2026" as const;
export const DELEGATE_REGISTRATION_TYPE = "Three-Day Delegate Pass" as const;
export const EVENT_PARTICIPANT_REGISTRATION_TYPE = "Event Participant Pass" as const;
export const DELEGATE_AND_EVENTS_REGISTRATION_TYPE = "Delegate + Events Pass" as const;

export type RegistrationProductType =
  | typeof DELEGATE_REGISTRATION_TYPE
  | typeof EVENT_PARTICIPANT_REGISTRATION_TYPE
  | typeof DELEGATE_AND_EVENTS_REGISTRATION_TYPE;

/**
 * Produces the canonical product snapshot stored with a registration. The
 * backend calls this after rebuilding the event selection from its own
 * catalogue, so the browser never decides the registration type or price.
 */
export function registrationTypeForSelection(
  delegatePassIncluded: boolean,
  selectedEventCount: number,
): RegistrationProductType {
  if (delegatePassIncluded && selectedEventCount > 0) {
    return DELEGATE_AND_EVENTS_REGISTRATION_TYPE;
  }
  return delegatePassIncluded ? DELEGATE_REGISTRATION_TYPE : EVENT_PARTICIPANT_REGISTRATION_TYPE;
}

export const DELEGATE_PASS_DAYS = [
  { day: "Day 1", date: "18 Dec", label: "Opening Night" },
  { day: "Day 2", date: "19 Dec", label: "Star Night" },
  { day: "Day 3", date: "20 Dec", label: "Pro Night" },
] as const;
