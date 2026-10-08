// Presentation aliases only. Unknown keys and all stored values retain their spelling.
const labels: Record<string, string> = {
  displayName: "Display name",
  discountType: "Discount type",
  discountValue: "Discount value",
  codeReplaced: "Code replaced",
  active: "Active",
  preview: "Preview",
  amount: "Amount",
  paymentId: "Payment ID",
  orderId: "Order ID",
  reason: "Reason",
  testMode: "Test mode",
  kind: "Kind",
  registrationId: "Registration ID",
  payloadPreserved: "Payload preserved",
  paymentStatus: "Payment status",
  outcome: "Outcome",
  previousStatus: "Previous status",
  status: "Status",
  notesPresent: "Notes present",
  organisation: "Organisation",
  tone: "Tone",
  allSessions: "All sessions",
  delivered: "Delivered",
  sessionsInvalidated: "Sessions invalidated",
  credentialVersion: "Credential version",
};

const actions: Record<string, string> = {
  "admin.login": "Organiser signed in",
  "admin.logout": "Organiser signed out",
  "registration.cash_confirmed": "Cash payment confirmed",
  "registration.razorpay_recovery_verified": "Payment recovery verified",
  "registration.deleted": "Registration deleted",
  "notification.retry_requested": "Notification retry requested",
  "coupon.created": "Coupon created",
  "coupon.updated": "Coupon updated",
  "coupon.activated": "Coupon activated",
  "coupon.deactivated": "Coupon deactivated",
  "coupon.archived": "Coupon archived",
  "coupon.deleted": "Coupon deleted",
  "sponsor.updated": "Sponsor enquiry updated",
  "sponsor.deleted": "Sponsor enquiry deleted",
  "announcement.published": "Announcement published",
  "announcement.activated": "Announcement activated",
  "announcement.deactivated": "Announcement deactivated",
  "announcement.deleted": "Announcement deleted",
};

const targets: Record<string, string> = {
  session: "Session",
  registration: "Registration",
  coupon: "Coupon",
  announcement: "Announcement",
  sponsor: "Sponsor enquiry",
  notification: "Notification",
};

export const auditLabel = (key: string) => (Object.hasOwn(labels, key) ? labels[key] : key);
export const auditAction = (action: string) =>
  Object.hasOwn(actions, action) ? actions[action] : action;
export const auditTarget = (target: string) =>
  Object.hasOwn(targets, target) ? targets[target] : target;

// Searching an exact displayed label must also work with the existing server search.
export function auditSearchQuery(query: string) {
  const label = query.trim().toLowerCase();
  return (
    [...Object.entries(actions), ...Object.entries(targets)].find(
      ([, value]) => value.toLowerCase() === label,
    )?.[0] ?? query
  );
}

const yesNoFields = new Set([
  "codeReplaced",
  "active",
  "preview",
  "testMode",
  "payloadPreserved",
  "notesPresent",
  "allSessions",
  "delivered",
  "sessionsInvalidated",
]);

export function auditScalar(value: unknown, key: string) {
  if (value === null) return "Not set";
  if (value === undefined) return "Not present";
  if (value === "") return "Empty text";
  if (typeof value === "boolean" && yesNoFields.has(key)) return value ? "Yes" : "No";
  return String(value);
}

/** Keep confidential fields out of both display and source views at every depth. */
export function visibleAuditDetails(value: unknown) {
  let hasHiddenFields = false;
  const visit = (item: unknown, parent = ""): unknown => {
    if (Array.isArray(item)) return item.map((child) => visit(child, parent));
    if (item !== null && typeof item === "object") {
      return Object.fromEntries(
        Object.entries(item).flatMap(([key, child]) => {
          if (
            /password|secret|token|coupon.?code|api.?key|private.?key|authorization/i.test(key) ||
            (/coupon/i.test(parent) && /^code$/i.test(key))
          ) {
            hasHiddenFields = true;
            return [];
          }
          return [[key, visit(child, key)]];
        }),
      );
    }
    return item;
  };
  return { value: visit(value), hasHiddenFields };
}
