import { z } from "zod";

export const staffAssignmentSchema = z.object({
  eventKey: z.string(),
  eventName: z.string(),
  gate: z.string(),
  role: z.literal("scanner"),
});
export type StaffAssignment = z.infer<typeof staffAssignmentSchema>;
export const staffIdentitySchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  displayName: z.string(),
  assignments: z.array(staffAssignmentSchema),
});
export type StaffIdentity = z.infer<typeof staffIdentitySchema>;
export const staffRowSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  active: z.boolean(),
  created_at: z.string(),
  assignments: z.array(staffAssignmentSchema),
});
export const staffPageSchema = z.object({ records: z.array(staffRowSchema), total: z.number() });
export type StaffRow = z.infer<typeof staffRowSchema>;
export const scanLogPageSchema = z.object({
  total: z.number(),
  accepted: z.number(),
  records: z.array(
    z.object({
      id: z.string(),
      event_key: z.string(),
      gate: z.string(),
      result: z.string(),
      scanned_at: z.string(),
      staffName: z.string().nullable(),
      delegateId: z.string().nullable(),
      participantName: z.string().nullable().optional(),
      originalGate: z.string().nullable().optional(),
      originalStaffName: z.string().nullable().optional(),
      originalCheckedInAt: z.string().nullable().optional(),
    }),
  ),
});
export type ScanLogPage = z.infer<typeof scanLogPageSchema>;
export const staffScanResultSchema = z.object({
  result: z.enum([
    "accepted",
    "already_used",
    "invalid_qr",
    "expired",
    "revoked",
    "wrong_event",
    "not_valid_today",
    "ticket_not_found",
    "unauthorized",
    "unapproved",
    "identity_required",
    "rate_limited",
    "disabled",
    "server_error",
  ]),
  details: z
    .object({
      fullName: z.string(),
      delegateId: z.string(),
      college: z.string(),
      eventName: z.string(),
      checkedInAt: z.string(),
      checkedInBy: z.string().nullable().optional(),
      gate: z.string(),
      selectedEvents: z
        .array(z.union([z.string(), z.object({ name: z.string() })]))
        .transform((items) => items.map((item) => (typeof item === "string" ? item : item.name))),
      delegatePassIncluded: z.boolean(),
    })
    .optional(),
});
export type StaffScanResult = z.infer<typeof staffScanResultSchema>;
