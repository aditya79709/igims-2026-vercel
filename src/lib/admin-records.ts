import type { Tables } from "@/integrations/supabase/types";
import { z } from "zod";

const metricCount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const adminAnalyticsSchema = z.object({
  generatedAt: z.string().datetime({ offset: true }),
  timezone: z.literal("Asia/Kolkata"),
  windowDays: z.literal(30),
  accounts: metricCount,
  signedInAccounts: metricCount,
  profiles: metricCount,
  registeredAccounts: metricCount,
  paidPurchasers: metricCount,
  paidRegistrations: metricCount,
  complimentaryRegistrations: metricCount,
  undatedPaidRegistrations: metricCount,
  delivery: z.object({
    pending: metricCount,
    processing: metricCount,
    failed: metricCount,
    sent: metricCount,
    delivered: metricCount,
    bounced: metricCount,
    complained: metricCount,
  }),
  daily: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        accounts: metricCount,
        registrations: metricCount,
        paidRegistrations: metricCount,
        complimentaryRegistrations: metricCount,
        revenue: metricCount,
      }),
    )
    .length(30),
});

export type AdminAnalytics = z.infer<typeof adminAnalyticsSchema>;

/** Fail closed on incomplete aggregates; never turn unavailable reporting into zeros. */
export function parseAdminAnalytics(value: unknown): AdminAnalytics | null {
  const result = adminAnalyticsSchema.safeParse(value);
  if (!result.success) return null;
  const analytics = result.data;
  const today = new Date(Date.parse(analytics.generatedAt) + 5.5 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const start = Date.parse(`${today}T00:00:00Z`) - 29 * 24 * 60 * 60 * 1000;
  if (
    analytics.signedInAccounts > analytics.accounts ||
    analytics.daily.some(
      (row, index) =>
        row.date !== new Date(start + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    )
  )
    return null;
  return analytics;
}

export type AdminRegistrationRecord = Tables<"registrations"> & {
  profiles: Pick<Tables<"profiles">, "year_of_study" | "city"> | null;
};

export type AdminOverview = {
  registrations: number;
  paid: number;
  pending: number;
  failed: number;
  demo: number;
  cashDue: number;
  recordedRevenue: number;
  sponsors: number;
  newSponsors: number;
  notifications: number;
  deliveryPending: number;
  deliveryFailed: number;
  deliverySent: number;
  auditEntries: number;
  analytics: AdminAnalytics | null;
  analyticsUnavailableReason: string | null;
};

export type AdminRecordKind = "registrations" | "sponsors" | "notifications" | "audit";
export type AdminPage<T> = { records: T[]; total: number; page: number; pageSize: number };

/** Keep spreadsheet cells as data, never an executable formula. */
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  const leading = Array.from(text).find((char) => char.trim() && char.charCodeAt(0) > 31);
  const safe = leading && "=+@-".includes(leading) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
