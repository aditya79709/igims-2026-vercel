import { z } from "zod";

export const admissionDates = ["2026-12-18", "2026-12-19", "2026-12-20"] as const;
export const passAdmissionDaySchema = z.object({
  date: z.enum(admissionDates),
  status: z.enum(["upcoming", "available", "checked_in", "expired", "revoked"]),
  checkedInAt: z.string().datetime({ offset: true }).nullable(),
  gate: z.string().nullable(),
});
export const passAdmissionSnapshotSchema = z.object({
  serverNow: z.string().datetime({ offset: true }),
  days: z
    .array(passAdmissionDaySchema)
    .max(3)
    .refine(
      (days) => new Set(days.map((day) => day.date)).size === days.length,
      "Duplicate admission date",
    ),
});
export type PassAdmissionDay = z.infer<typeof passAdmissionDaySchema>;
export type PassAdmissionSnapshot = z.infer<typeof passAdmissionSnapshotSchema>;
export function admissionDateInIndia(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}
