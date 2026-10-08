import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP, setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import type { Tables } from "@/integrations/supabase/types";
import type { AdminOverview, AdminRegistrationRecord } from "@/lib/admin-records";

const delegateIdSchema = z.string().regex(/^CRB\d{2}-[A-Z0-9]{6}$/);

const loginSchema = z.object({
  password: z.string().min(1).max(200),
});

const cashPaymentSchema = z.object({
  delegateId: delegateIdSchema,
});

const razorpayRecoverySchema = z.object({
  delegateId: delegateIdSchema,
  paymentId: z
    .string()
    .trim()
    .regex(/^pay_[A-Za-z0-9]{8,64}$/, "Enter the captured Razorpay Payment ID (pay_...)."),
  reason: z.string().trim().min(10).max(500),
});

const deleteRegistrationSchema = z.object({
  id: z.string().uuid(),
  delegateId: delegateIdSchema,
});

const announcementSchema = z
  .object({
    message: z.string().trim().min(1).max(280),
    tone: z.enum(["info", "important", "urgent", "success"]),
    linkLabel: z.string().trim().max(40).optional(),
    linkUrl: z
      .string()
      .trim()
      .max(240)
      .regex(/^\/(?!\/)[^\s]*$/, "Use a website path such as /register or /schedule.")
      .optional(),
    endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .superRefine((value, context) => {
    if (Boolean(value.linkLabel) !== Boolean(value.linkUrl)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [value.linkLabel ? "linkUrl" : "linkLabel"],
        message: "Add both the link label and website path, or leave both empty.",
      });
    }
  });

const announcementStateSchema = z.object({
  id: z.string().uuid(),
  active: z.boolean(),
});

const announcementIdSchema = z.object({ id: z.string().uuid() });
const notificationRetrySchema = z.object({ id: z.string().uuid() });
const sponsorStatusSchema = z.enum([
  "new",
  "contacted",
  "in_discussion",
  "confirmed",
  "declined",
  "archived",
]);
const sponsorUpdateSchema = z.object({
  id: z.string().uuid(),
  status: sponsorStatusSchema,
  adminNotes: z.string().trim().max(4000),
});
const sponsorIdSchema = z.object({ id: z.string().uuid() });

const couponCodeInputSchema = z.string().trim().min(3).max(64);
const couponDraftSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    description: z.string().trim().max(240).optional(),
    discountType: z.enum(["fixed", "percent"]),
    discountValue: z.number().int().min(1).max(1_000_000),
    maximumDiscount: z.number().int().positive().max(10_000_000).nullable(),
    minimumSubtotal: z.number().int().min(0).max(10_000_000),
    usageLimit: z.number().int().positive().max(1_000_000).nullable(),
    perUserLimit: z.number().int().min(1).max(100),
    startsAt: z.string().datetime({ offset: true }).nullable(),
    endsAt: z.string().datetime({ offset: true }).nullable(),
    isActive: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.discountType === "percent" && value.discountValue > 100) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage coupons must be between 1 and 100 percent.",
      });
    }
    if (value.discountType === "fixed" && value.maximumDiscount !== null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maximumDiscount"],
        message: "A maximum cap applies only to percentage coupons.",
      });
    }
    if (value.discountType === "percent" && value.discountValue === 100) {
      const startsAt = value.startsAt ? new Date(value.startsAt).getTime() : Date.now();
      const endsAt = value.endsAt ? new Date(value.endsAt).getTime() : null;
      if (value.maximumDiscount !== null) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["maximumDiscount"],
          message: "A 100 percent complimentary coupon cannot have a discount cap.",
        });
      }
      if (!endsAt || endsAt > startsAt + 31 * 24 * 60 * 60 * 1000) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsAt"],
          message: "A 100 percent complimentary coupon must expire within 31 days.",
        });
      }
    }
    if (
      value.startsAt &&
      value.endsAt &&
      new Date(value.endsAt).getTime() <= new Date(value.startsAt).getTime()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "Coupon end time must be after its start time.",
      });
    }
    if (value.isActive && value.endsAt && new Date(value.endsAt).getTime() <= Date.now()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "An active coupon cannot have an end time in the past.",
      });
    }
  });

const createCouponSchema = z.object({ code: couponCodeInputSchema }).and(couponDraftSchema);
const updateCouponSchema = z
  .object({ id: z.string().uuid(), code: couponCodeInputSchema.optional() })
  .and(couponDraftSchema);
const couponStateSchema = z.object({ id: z.string().uuid(), active: z.boolean() });
const couponIdSchema = z.object({ id: z.string().uuid() });
const couponDryRunSchema = z.object({
  id: z.string().uuid(),
  subtotal: z.number().int().min(0).max(10_000_000),
});

type CouponRow = Tables<"coupons">;
type CouponMetricRow = {
  coupon_id: string;
  reserved_count: number;
  redeemed_count: number;
  refunded_count: number;
  accounted_count: number;
  max_user_count: number;
};

export type AdminCoupon = {
  id: string;
  codeHint: string;
  displayName: string;
  description: string | null;
  discountType: "fixed" | "percent";
  discountValue: number;
  maximumDiscount: number | null;
  minimumSubtotal: number;
  usageLimit: number | null;
  perUserLimit: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reservedCount: number;
  redeemedCount: number;
  refundedCount: number;
  accountedCount: number;
  maxUserCount: number;
  remainingCapacity: number | null;
  utilisationPercent: number | null;
  endsSoon: boolean;
  operationalStatus: "working" | "scheduled" | "not_working";
  healthReason: string;
  status: "active" | "inactive" | "scheduled" | "expired" | "exhausted" | "archived";
};

export type AdminSponsorInquiry = Tables<"sponsor_inquiries">;

export type AdminSystemHealth = {
  generatedAt: string;
  checks: Array<{
    id: string;
    label: string;
    status: "operational" | "attention" | "disabled";
    detail: string;
  }>;
  delivery: {
    pending: number;
    processing: number | null;
    failed: number;
    sent: number;
    pendingIncludesProcessing?: boolean;
  };
};

export type AdminDataScope = {
  registrations: { loaded: number; total: number; truncated: boolean };
  sponsors: { loaded: number; total: number; truncated: boolean };
  notifications: { loaded: number; limit: number; truncated: boolean };
};

function protectPrivateResponse() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Cookie, Origin, Sec-Fetch-Site",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    }),
  );
}

function isTrustedAdminRequest() {
  const fetchSite = getRequestHeader("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  const source = getRequestHeader("origin") ?? getRequestHeader("referer");
  const targetHost = getRequestHeader("host")?.split(",")[0]?.trim();
  if (!source || !targetHost) return false;

  try {
    const sourceUrl = new URL(source);
    if (sourceUrl.host !== targetHost) return false;
    if (process.env.NODE_ENV === "production") {
      if (sourceUrl.protocol !== "https:") return false;
      const configuredSiteUrl = process.env.PUBLIC_SITE_URL?.trim();
      if (configuredSiteUrl && sourceUrl.origin !== new URL(configuredSiteUrl).origin) return false;
      return true;
    }
    return (
      sourceUrl.protocol === "https:" ||
      sourceUrl.hostname === "localhost" ||
      sourceUrl.hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

const SAFE_COUPON_COLUMNS =
  "id, code_hint, display_name, description, discount_type, discount_value, maximum_discount, minimum_subtotal, usage_limit, per_user_limit, starts_at, ends_at, is_active, archived_at, created_at, updated_at" as const;

function mapAdminCoupons(rows: CouponRow[], metrics: CouponMetricRow[]): AdminCoupon[] {
  const now = Date.now();
  const metricByCoupon = new Map(metrics.map((metric) => [metric.coupon_id, metric]));
  return rows.map((row) => {
    const metric = metricByCoupon.get(row.id);
    const reservedCount = Number(metric?.reserved_count ?? 0);
    const redeemedCount = Number(metric?.redeemed_count ?? 0);
    const refundedCount = Number(metric?.refunded_count ?? 0);
    const accountedCount = Number(metric?.accounted_count ?? 0);
    const maxUserCount = Number(metric?.max_user_count ?? 0);
    const startsAt = row.starts_at ? new Date(row.starts_at).getTime() : null;
    const endsAt = row.ends_at ? new Date(row.ends_at).getTime() : null;
    const status: AdminCoupon["status"] = row.archived_at
      ? "archived"
      : !row.is_active
        ? "inactive"
        : startsAt && startsAt > now
          ? "scheduled"
          : endsAt && endsAt <= now
            ? "expired"
            : row.usage_limit !== null && accountedCount >= row.usage_limit
              ? "exhausted"
              : "active";
    const remainingCapacity =
      row.usage_limit === null ? null : Math.max(0, row.usage_limit - accountedCount);
    const utilisationPercent =
      row.usage_limit === null
        ? null
        : Math.min(100, Math.round((accountedCount / row.usage_limit) * 100));
    const endsSoon =
      status === "active" && endsAt !== null && endsAt > now && endsAt - now <= 72 * 60 * 60 * 1000;
    const operationalStatus: AdminCoupon["operationalStatus"] =
      status === "active" ? "working" : status === "scheduled" ? "scheduled" : "not_working";
    const healthReason =
      status === "archived"
        ? "Archived and retained only for financial history."
        : status === "inactive"
          ? "Paused by an organiser; checkout will reject this code."
          : status === "scheduled"
            ? `Scheduled to open ${row.starts_at ? new Date(row.starts_at).toLocaleString("en-IN") : "later"}.`
            : status === "expired"
              ? "Expired; update its schedule before activation."
              : status === "exhausted"
                ? "Usage limit reached; checkout will reject this code."
                : endsSoon
                  ? "Working now, but its schedule ends within 72 hours."
                  : utilisationPercent !== null && utilisationPercent >= 90
                    ? "Working now, but fewer than 10% of uses remain."
                    : "Working and eligible for secure checkout validation.";
    return {
      id: row.id,
      codeHint: row.code_hint,
      displayName: row.display_name,
      description: row.description,
      discountType: row.discount_type as AdminCoupon["discountType"],
      discountValue: row.discount_value,
      maximumDiscount: row.maximum_discount,
      minimumSubtotal: row.minimum_subtotal,
      usageLimit: row.usage_limit,
      perUserLimit: row.per_user_limit,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      isActive: row.is_active,
      archivedAt: row.archived_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      reservedCount,
      redeemedCount,
      refundedCount,
      accountedCount,
      maxUserCount,
      remainingCapacity,
      utilisationPercent,
      endsSoon,
      operationalStatus,
      healthReason,
      status,
    };
  });
}

async function loadCouponData() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [couponResult, metricResult] = await Promise.all([
    supabaseAdmin
      .from("coupons")
      .select(SAFE_COUPON_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabaseAdmin.rpc("get_admin_coupon_metrics"),
  ]);
  if (couponResult.error || metricResult.error) {
    console.error(
      "[Admin] Unable to load managed coupons",
      couponResult.error?.code ?? metricResult.error?.code,
    );
    throw new Error("Coupon management data could not be loaded.");
  }
  return mapAdminCoupons(
    (couponResult.data ?? []) as CouponRow[],
    (metricResult.data ?? []) as CouponMetricRow[],
  );
}

function configurationCheck(
  id: string,
  label: string,
  names: string[],
  detail: string,
): AdminSystemHealth["checks"][number] {
  const missing = names.filter((name) => !process.env[name]?.trim());
  return {
    id,
    label,
    status: "attention",
    detail:
      missing.length === 0
        ? `${detail} Configuration detected only; a live end-to-end check is still required.`
        : `Missing server configuration: ${missing.join(", ")}. Add these in the hosting environment; no secret value is exposed here.`,
  };
}

function buildSystemHealth(overview: AdminOverview): AdminSystemHealth {
  const delivery = overview.analytics?.delivery ?? {
    pending: overview.deliveryPending,
    processing: null,
    failed: overview.deliveryFailed,
    sent: overview.deliverySent,
    pendingIncludesProcessing: true,
  };
  return {
    generatedAt: new Date().toISOString(),
    checks: [
      {
        id: "database",
        label: "Database and coupon aggregates",
        status: "operational",
        detail: "Private database queries and bounded coupon metrics completed successfully.",
      },
      {
        id: "authentication",
        label: "Google sign-in and profiles",
        status: "attention",
        detail:
          "Database-backed profiles are reachable. Confirm the Google provider toggle and redirect URLs in Supabase after any domain change.",
      },
      configurationCheck(
        "turnstile",
        "Cloudflare Turnstile",
        ["TURNSTILE_SECRET_KEY"],
        "Server verification is configured for protected public forms.",
      ),
      configurationCheck(
        "razorpay",
        "Razorpay payments",
        ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"],
        "Order creation, server verification and webhook verification are configured.",
      ),
      configurationCheck(
        "email",
        "Confirmation email sending",
        ["RESEND_API_KEY", "EMAIL_FROM", "ADMIN_NOTIFICATION_EMAILS"],
        "Delegate and organiser email delivery is configured through the server queue.",
      ),
      configurationCheck(
        "email-receipts",
        "Email delivery tracking",
        ["RESEND_WEBHOOK_SECRET"],
        "Signed provider receipts distinguish accepted emails from delivered, bounced or complained messages.",
      ),
      configurationCheck(
        "scheduler",
        "Notification retry worker",
        ["CRON_SECRET"],
        "The protected retry worker is configured. The current daily schedule is a fallback, not a high-volume delivery guarantee; arrange a frequent scheduler before ticket-sales traffic increases.",
      ),
    ],
    delivery,
  };
}

async function loadAdminCoupon(couponId: string) {
  const coupons = await loadCouponData();
  return coupons.find((coupon) => coupon.id === couponId) ?? null;
}

async function loadAdminData() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { loadAdminOverview } = await import("@/lib/admin-records.server");
  const [
    registrationResult,
    announcementResult,
    auditResult,
    notificationResult,
    coupons,
    sponsorResult,
    overview,
  ] = await Promise.all([
    supabaseAdmin
      .from("registrations")
      .select("*, profiles:profiles!registrations_user_id_fkey(year_of_study, city)", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(25),
    supabaseAdmin
      .from("site_announcements")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin
      .from("admin_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(75),
    supabaseAdmin
      .from("registration_notification_outbox")
      .select(
        "id, registration_id, kind, source, status, attempt_count, max_attempts, next_attempt_at, last_error, sent_at, created_at, delivery_state, delivery_event_at, registrations:registrations!registration_notification_outbox_registration_id_fkey(delegate_id, full_name, email)",
      )
      .order("created_at", { ascending: false })
      .limit(150),
    loadCouponData(),
    supabaseAdmin
      .from("sponsor_inquiries")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(25),
    loadAdminOverview(),
  ]);

  const error =
    registrationResult.error ||
    announcementResult.error ||
    auditResult.error ||
    notificationResult.error ||
    sponsorResult.error;
  if (error) {
    console.error("[Admin] Unable to load dashboard data", error);
    throw new Error("The administration database could not be loaded.");
  }

  const notifications = notificationResult.data ?? [];
  const registrations = registrationResult.data ?? [];
  const sponsorInquiries = sponsorResult.data ?? [];
  return {
    overview,
    registrations,
    announcements: announcementResult.data ?? [],
    auditLog: auditResult.data ?? [],
    notifications,
    coupons,
    sponsorInquiries,
    systemHealth: buildSystemHealth(overview),
    dataScope: {
      registrations: {
        loaded: registrations.length,
        total: registrationResult.count ?? registrations.length,
        truncated: (registrationResult.count ?? registrations.length) > registrations.length,
      },
      sponsors: {
        loaded: sponsorInquiries.length,
        total: sponsorResult.count ?? sponsorInquiries.length,
        truncated: (sponsorResult.count ?? sponsorInquiries.length) > sponsorInquiries.length,
      },
      notifications: {
        loaded: notifications.length,
        limit: 150,
        truncated: notifications.length === 150,
      },
    } satisfies AdminDataScope,
  };
}

async function logAudit(
  action: string,
  targetType: "session" | "registration" | "announcement" | "notification" | "coupon" | "sponsor",
  targetId: string | null,
  details: Record<string, string | number | boolean | null> = {},
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("admin_audit_log")
    .insert({ action, target_type: targetType, target_id: targetId, details })
    .select("*")
    .single();
  if (error) console.error("[Admin] Unable to write audit entry", error);
  return data ?? null;
}

async function hasAdminSession() {
  const { requireAdminSession } = await import("@/lib/admin-session.server");
  return requireAdminSession();
}

export const getAdminDashboard = createServerFn({ method: "GET" }).handler(async () => {
  protectPrivateResponse();

  const { adminConfiguration } = await import("@/lib/admin-session.server");
  const configuration = adminConfiguration();
  if (configuration.missing.length) {
    console.error("[Admin] Server configuration is incomplete", configuration.missing);
    return { state: "needs_configuration" as const };
  }

  if (!(await hasAdminSession())) return { state: "logged_out" as const };

  try {
    return { state: "ready" as const, ...(await loadAdminData()) };
  } catch (error) {
    return {
      state: "error" as const,
      message: error instanceof Error ? error.message : "The dashboard could not be loaded.",
    };
  }
});

const adminPageSchema = z
  .object({
    query: z.string().trim().max(120).default(""),
    status: z.string().max(32).default("all"),
    method: z.string().max(32).default("all"),
    page: z.number().int().min(1).max(40000).default(1),
    pageSize: z.number().int().min(1).max(200).default(25),
    before: z.string().datetime({ offset: true }).optional(),
    cursorCreated: z.string().datetime({ offset: true }).optional(),
    cursorId: z.string().uuid().optional(),
  })
  .refine(
    (value) => Boolean(value.cursorCreated) === Boolean(value.cursorId),
    "Incomplete page cursor.",
  );

async function requirePrivateAdminRead() {
  protectPrivateResponse();
  if (!(await hasAdminSession()))
    throw new Error("Your organiser session has expired. Sign in again.");
}

export const getAdminTotals = createServerFn({ method: "GET" }).handler(async () => {
  await requirePrivateAdminRead();
  const { loadAdminOverview } = await import("@/lib/admin-records.server");
  return loadAdminOverview();
});

export const getAdminAccountPage = createServerFn({ method: "GET" })
  .validator(
    z.object({
      page: z.number().int().min(1).max(40000).default(1),
      pageSize: z.number().int().min(1).max(100).default(25),
    }),
  )
  .handler(async ({ data }) => {
    await requirePrivateAdminRead();
    const { loadAdminAccountPage } = await import("@/lib/admin-records.server");
    return loadAdminAccountPage(data);
  });

export const getAdminRegistrationPage = createServerFn({ method: "GET" })
  .validator(adminPageSchema)
  .handler(async ({ data }) => {
    await requirePrivateAdminRead();
    const { loadAdminRecordPage } = await import("@/lib/admin-records.server");
    return loadAdminRecordPage<AdminRegistrationRecord>({ ...data, kind: "registrations" });
  });

export const getAdminSponsorPage = createServerFn({ method: "GET" })
  .validator(adminPageSchema)
  .handler(async ({ data }) => {
    await requirePrivateAdminRead();
    const { loadAdminRecordPage } = await import("@/lib/admin-records.server");
    return loadAdminRecordPage<Tables<"sponsor_inquiries">>({ ...data, kind: "sponsors" });
  });

export const getAdminNotificationPage = createServerFn({ method: "GET" })
  .validator(adminPageSchema)
  .handler(async ({ data }) => {
    await requirePrivateAdminRead();
    const { loadAdminRecordPage } = await import("@/lib/admin-records.server");
    return loadAdminRecordPage<Awaited<ReturnType<typeof loadAdminData>>["notifications"][number]>({
      ...data,
      kind: "notifications",
    });
  });

export const getAdminAuditPage = createServerFn({ method: "GET" })
  .validator(adminPageSchema)
  .handler(async ({ data }) => {
    await requirePrivateAdminRead();
    const { loadAdminRecordPage } = await import("@/lib/admin-records.server");
    return loadAdminRecordPage<Tables<"admin_audit_log">>({ ...data, kind: "audit" });
  });

export const loginAdmin = createServerFn({ method: "POST" })
  .validator(loginSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest()) {
      return { ok: false as const, message: "This sign-in request was rejected." };
    }

    const { adminConfiguration, startAdminSession, verifyAdminCredential } =
      await import("@/lib/admin-session.server");
    const configuration = adminConfiguration();
    if (configuration.missing.length) {
      return { ok: false as const, message: "The admin dashboard is not configured yet." };
    }

    const { createHmac } = await import("node:crypto");
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    const fingerprint = createHmac("sha256", configuration.rateLimitSecret)
      .update(`admin-login|${ip}`)
      .digest("hex");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: loginAllowed, error: throttleError } = await supabaseAdmin.rpc(
      "consume_admin_login_attempt",
      {
        p_fingerprint: fingerprint,
        p_window_seconds: 15 * 60,
        p_max_attempts: 5,
      },
    );
    if (throttleError) {
      console.error("[Admin] Login throttle unavailable", throttleError.code);
      return { ok: false as const, message: "Sign-in could not be completed. Try again shortly." };
    }
    if (loginAllowed !== true) {
      return { ok: false as const, message: "Too many attempts. Try again in 15 minutes." };
    }

    let credential: Awaited<ReturnType<typeof verifyAdminCredential>>;
    try {
      credential = await verifyAdminCredential(data.password);
    } catch {
      return { ok: false as const, message: "Sign-in could not be completed. Try again shortly." };
    }
    if (!credential.valid) {
      return { ok: false as const, message: "Incorrect password." };
    }

    await supabaseAdmin.from("admin_login_attempts").delete().eq("fingerprint", fingerprint);

    const session = await startAdminSession(credential.sessionVersion);
    await logAudit("admin.login", "session", null);

    try {
      return { ok: true as const, ...(await loadAdminData()) };
    } catch (error) {
      await session.clear();
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "The dashboard could not be loaded.",
      };
    }
  });

export const logoutAdmin = createServerFn({ method: "POST" }).handler(async () => {
  protectPrivateResponse();
  if (!isTrustedAdminRequest()) return { ok: false as const };
  const { requireAdminSession, revokeAdminSessions } = await import("@/lib/admin-session.server");
  const session = await requireAdminSession();
  if (!session) return { ok: false as const };
  await revokeAdminSessions(session.data.credentialVersion!);
  await logAudit("admin.logout", "session", null, { allSessions: true });
  await session.clear();
  return { ok: true as const };
});

export const confirmCashPayment = createServerFn({ method: "POST" })
  .validator(cashPaymentSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: registration, error } = await supabaseAdmin
      .from("registrations")
      .update({ payment_status: "paid", paid_at: new Date().toISOString() })
      .eq("delegate_id", data.delegateId)
      .eq("payment_method", "cash")
      .eq("payment_status", "pending")
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("[Admin] Unable to confirm cash payment", error);
      return { ok: false as const, message: "Cash payment could not be confirmed." };
    }
    if (!registration) {
      return {
        ok: false as const,
        message: "Only pending cash-at-entry registrations can be confirmed.",
      };
    }

    const auditEntry = await logAudit(
      "registration.cash_confirmed",
      "registration",
      data.delegateId,
      {
        amount: registration.amount_due,
      },
    );
    try {
      const { prepareAndDispatchRegistrationNotifications } =
        await import("@/lib/registration-notifications.server");
      await prepareAndDispatchRegistrationNotifications(registration.id);
    } catch (notificationError) {
      console.error(
        "[Admin] Cash confirmation saved; notification remains queued",
        notificationError,
      );
    }
    return { ok: true as const, registration, auditEntry };
  });

export const approveVerifiedRazorpayPayment = createServerFn({ method: "POST" })
  .validator(razorpayRecoverySchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("registrations")
      .select(
        "id, delegate_id, payment_method, payment_status, razorpay_order_id, razorpay_payment_id",
      )
      .eq("delegate_id", data.delegateId)
      .maybeSingle();

    if (readError || !existing) {
      return { ok: false as const, message: "That registration could not be found." };
    }
    if (existing.payment_method !== "razorpay" || !existing.razorpay_order_id) {
      return {
        ok: false as const,
        message: "Only a Razorpay registration with an existing order can use online recovery.",
      };
    }
    if (existing.payment_status === "refunded") {
      return { ok: false as const, message: "A refunded registration cannot be reactivated." };
    }
    if (
      ["paid", "test_paid"].includes(existing.payment_status) &&
      existing.razorpay_payment_id === data.paymentId
    ) {
      const { data: registration } = await supabaseAdmin
        .from("registrations")
        .select("*, profiles:profiles!registrations_user_id_fkey(year_of_study, city)")
        .eq("id", existing.id)
        .single();
      return {
        ok: true as const,
        registration,
        notifications: [] as Awaited<ReturnType<typeof loadAdminData>>["notifications"],
        auditEntry: null,
        alreadyConfirmed: true as const,
      };
    }
    if (!["pending", "failed"].includes(existing.payment_status)) {
      return {
        ok: false as const,
        message: "Only pending or failed Razorpay registrations can be recovered.",
      };
    }

    try {
      const {
        fetchRazorpayOrder,
        fetchRazorpayPayment,
        markRegistrationPaymentPaid,
        verifyOrderAgainstRegistration,
        verifyPaymentAgainstOrder,
      } = await import("@/lib/razorpay.server");
      const [order, payment] = await Promise.all([
        fetchRazorpayOrder(existing.razorpay_order_id),
        fetchRazorpayPayment(data.paymentId),
      ]);
      const orderMatch = await verifyOrderAgainstRegistration(order, data.delegateId);
      if (!orderMatch.ok || !verifyPaymentAgainstOrder(payment, order)) {
        return {
          ok: false as const,
          message:
            "Razorpay does not show this payment as fully captured for the registration amount and order.",
        };
      }

      const activation = await markRegistrationPaymentPaid(data.delegateId, order.id, payment.id);
      const [{ data: registration, error: registrationError }, { data: notifications }] =
        await Promise.all([
          supabaseAdmin
            .from("registrations")
            .select("*, profiles:profiles!registrations_user_id_fkey(year_of_study, city)")
            .eq("id", existing.id)
            .single(),
          supabaseAdmin
            .from("registration_notification_outbox")
            .select(
              "id, registration_id, kind, source, status, attempt_count, max_attempts, next_attempt_at, last_error, sent_at, created_at, delivery_state, delivery_event_at, registrations:registrations!registration_notification_outbox_registration_id_fkey(delegate_id, full_name, email)",
            )
            .eq("registration_id", existing.id)
            .order("created_at", { ascending: false }),
        ]);
      if (registrationError || !registration) {
        throw new Error(
          "The verified payment was saved, but the updated record could not be loaded.",
        );
      }

      const auditEntry = await logAudit(
        "registration.razorpay_recovery_verified",
        "registration",
        data.delegateId,
        {
          paymentId: payment.id,
          orderId: order.id,
          reason: data.reason,
          testMode: activation.testMode,
        },
      );
      return {
        ok: true as const,
        registration,
        notifications: notifications ?? [],
        auditEntry,
        alreadyConfirmed: false as const,
      };
    } catch (error) {
      console.error("[Admin] Razorpay recovery verification failed", error);
      return {
        ok: false as const,
        message:
          error instanceof Error
            ? error.message
            : "Razorpay could not verify this payment. Nothing was approved.",
      };
    }
  });

export const retryRegistrationNotification = createServerFn({ method: "POST" })
  .validator(notificationRetrySchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("registration_notification_outbox")
      .select(
        "id, registration_id, kind, status, attempt_count, max_attempts, provider_first_attempt_at, delivery_payload",
      )
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !existing) {
      return { ok: false as const, message: "That notification no longer exists." };
    }
    if (existing.status !== "failed") {
      return { ok: false as const, message: "Only a failed notification can be retried." };
    }
    const { requiresEmailRetryReview, EMAIL_REVIEW_REQUIRED } =
      await import("@/lib/email-retry-safety");
    if (requiresEmailRetryReview(existing)) {
      return { ok: false as const, message: EMAIL_REVIEW_REQUIRED };
    }

    const { data: queued, error: queueError } = await supabaseAdmin
      .from("registration_notification_outbox")
      .update({
        status: "pending",
        next_attempt_at: new Date().toISOString(),
        processing_token: null,
        locked_at: null,
        last_error: null,
        // Retain the exact payload for the existing provider idempotency key.
        // An intentional resend is a separate, rate-limited job, not a retry.
        max_attempts: Math.min(20, Math.max(existing.max_attempts, existing.attempt_count + 3)),
      })
      .eq("id", existing.id)
      .eq("status", "failed")
      .select("id")
      .maybeSingle();
    if (queueError || !queued) {
      return { ok: false as const, message: "The notification could not be queued for retry." };
    }

    try {
      const { dispatchRegistrationNotifications } =
        await import("@/lib/registration-notifications.server");
      await dispatchRegistrationNotifications({ jobId: existing.id, limit: 1 });
    } catch (deliveryError) {
      console.error("[Admin] Notification retry queued; immediate delivery failed", deliveryError);
    }

    const { data: notification } = await supabaseAdmin
      .from("registration_notification_outbox")
      .select(
        "id, registration_id, kind, source, status, attempt_count, max_attempts, next_attempt_at, last_error, sent_at, created_at, delivery_state, delivery_event_at, registrations:registrations!registration_notification_outbox_registration_id_fkey(delegate_id, full_name, email)",
      )
      .eq("id", existing.id)
      .single();
    const auditEntry = await logAudit("notification.retry_requested", "notification", existing.id, {
      kind: existing.kind,
      registrationId: existing.registration_id,
      payloadPreserved: true,
    });
    return { ok: true as const, notification, auditEntry };
  });

export const deleteRegistration = createServerFn({ method: "POST" })
  .validator(deleteRegistrationSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("registrations")
      .select("id, delegate_id, payment_status, amount_due")
      .eq("id", data.id)
      .eq("delegate_id", data.delegateId)
      .maybeSingle();
    if (readError) {
      console.error("[Admin] Unable to check registration before deletion", readError.code);
      return { ok: false as const, message: "The registration could not be checked." };
    }
    if (!existing) return { ok: false as const, message: "That registration no longer exists." };
    if (!["pending", "failed"].includes(existing.payment_status)) {
      return {
        ok: false as const,
        message:
          "Confirmed and refunded registrations are retained as financial audit records. Only pending or failed drafts can be permanently deleted.",
      };
    }

    const { data: deleted, error } = await supabaseAdmin
      .from("registrations")
      .delete()
      .eq("id", data.id)
      .eq("delegate_id", data.delegateId)
      .in("payment_status", ["pending", "failed"])
      .select("id, delegate_id, payment_status, amount_due")
      .maybeSingle();

    if (error) {
      console.error("[Admin] Unable to delete registration", error);
      return { ok: false as const, message: "The registration could not be deleted." };
    }
    if (!deleted) {
      return {
        ok: false as const,
        message: "The registration changed while it was being checked and was not deleted.",
      };
    }

    const auditEntry = await logAudit("registration.deleted", "registration", deleted.delegate_id, {
      paymentStatus: deleted.payment_status,
      amount: deleted.amount_due,
    });
    return { ok: true as const, id: deleted.id, auditEntry };
  });

export const getAdminCoupons = createServerFn({ method: "GET" }).handler(async () => {
  protectPrivateResponse();
  if (!(await hasAdminSession())) {
    return { ok: false as const, message: "Your admin session has expired." };
  }
  try {
    return { ok: true as const, coupons: await loadCouponData() };
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error ? error.message : "Coupons could not be loaded.",
    };
  }
});

export const dryRunAdminCoupon = createServerFn({ method: "POST" })
  .validator(couponDryRunSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }
    try {
      const coupon = await loadAdminCoupon(data.id);
      if (!coupon) return { ok: false as const, message: "That coupon no longer exists." };
      if (coupon.operationalStatus !== "working") {
        return {
          ok: true as const,
          eligible: false as const,
          message: coupon.healthReason,
          subtotal: data.subtotal,
          discountAmount: 0,
          amountDue: data.subtotal,
        };
      }
      if (data.subtotal < coupon.minimumSubtotal) {
        return {
          ok: true as const,
          eligible: false as const,
          message: `Subtotal must be at least ₹${coupon.minimumSubtotal.toLocaleString("en-IN")}.`,
          subtotal: data.subtotal,
          discountAmount: 0,
          amountDue: data.subtotal,
        };
      }
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: discount, error } = await supabaseAdmin.rpc("calculate_coupon_discount", {
        p_discount_type: coupon.discountType,
        p_discount_value: coupon.discountValue,
        p_maximum_discount: coupon.maximumDiscount,
        p_subtotal: data.subtotal,
      });
      if (error || typeof discount !== "number") {
        throw new Error("The canonical pricing function did not return a result.");
      }
      const discountAmount = Math.max(0, Math.min(data.subtotal, discount));
      return {
        ok: true as const,
        eligible: true as const,
        message:
          discountAmount === data.subtotal
            ? "Configuration check passed: this subtotal becomes complimentary."
            : "Configuration check passed for this subtotal.",
        subtotal: data.subtotal,
        discountAmount,
        amountDue: data.subtotal - discountAmount,
      };
    } catch (error) {
      return {
        ok: false as const,
        message:
          error instanceof Error ? error.message : "The coupon check could not be completed.",
      };
    }
  });

function couponDatabaseValues(data: z.infer<typeof couponDraftSchema>) {
  return {
    display_name: data.displayName,
    description: data.description?.trim() || null,
    discount_type: data.discountType,
    discount_value: data.discountValue,
    maximum_discount: data.discountType === "percent" ? data.maximumDiscount : null,
    minimum_subtotal: data.minimumSubtotal,
    usage_limit: data.usageLimit,
    per_user_limit: data.perUserLimit,
    starts_at: data.startsAt,
    ends_at: data.endsAt,
    is_active: data.isActive,
  };
}

function couponWriteErrorMessage(
  error: { code?: string; message?: string; details?: string } | null,
  fallback: string,
) {
  const detail = `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();
  if (detail.includes("complimentary_coupon_cannot_have_cap")) {
    return "Remove the maximum discount cap from the 100% complimentary coupon.";
  }
  if (detail.includes("complimentary_coupon_expiry_required")) {
    return "Choose an expiry date and time within 31 days for the 100% complimentary coupon.";
  }
  if (detail.includes("coupons_schedule_check")) {
    return "The coupon expiry must be after its start date and time.";
  }
  if (detail.includes("coupons_discount_value_check") || detail.includes("discount_value")) {
    return "Use a percentage from 1 to 100, or a valid fixed discount amount.";
  }
  if (error?.code === "23514") {
    return "The coupon values or schedule did not pass the secure database validation.";
  }
  return fallback;
}

async function couponCodeFields(code: string) {
  const [{ hashManagedCouponCode }, { isReservedDemoCouponCode }] = await Promise.all([
    import("@/lib/coupons.server"),
    import("@/lib/demo-registration.server"),
  ]);
  if (isReservedDemoCouponCode(code)) {
    throw new Error("That code is reserved for an organiser-only workflow.");
  }
  const { normalizedCode, codeHash, codeHint } = hashManagedCouponCode(code);
  return { normalizedCode, code_hash: codeHash, code_hint: codeHint };
}

async function validateCouponLimits(
  couponId: string,
  usageLimit: number | null,
  perUserLimit: number,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("get_admin_coupon_metrics");
  if (error) throw new Error("Coupon usage could not be checked.");
  const metric = (data ?? []).find((row) => row.coupon_id === couponId);
  const accountedCount = Number(metric?.accounted_count ?? 0);
  if (usageLimit !== null && usageLimit < accountedCount) {
    throw new Error(`Usage limit cannot be lower than the ${accountedCount} accounted uses.`);
  }
  const largestUserCount = Number(metric?.max_user_count ?? 0);
  if (perUserLimit < largestUserCount) {
    throw new Error(
      `Per-account limit cannot be lower than the existing maximum of ${largestUserCount}.`,
    );
  }
}

export const createCoupon = createServerFn({ method: "POST" })
  .validator(createCouponSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    try {
      const codeFields = await couponCodeFields(data.code);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: inserted, error } = await supabaseAdmin
        .from("coupons")
        .insert({
          ...couponDatabaseValues(data),
          code_hash: codeFields.code_hash,
          code_hint: codeFields.code_hint,
        })
        .select("id")
        .single();
      if (error?.code === "23505") {
        return { ok: false as const, message: "A coupon with that code already exists." };
      }
      if (error || !inserted) {
        console.error("[Admin] Coupon creation failed", error?.code);
        return {
          ok: false as const,
          message: couponWriteErrorMessage(error, "The coupon could not be created."),
        };
      }

      const coupon = await loadAdminCoupon(inserted.id);
      if (!coupon) return { ok: false as const, message: "The coupon could not be loaded." };
      const auditEntry = await logAudit("coupon.created", "coupon", coupon.id, {
        displayName: coupon.displayName,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      });
      return {
        ok: true as const,
        coupon,
        createdCode: codeFields.normalizedCode,
        auditEntry,
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "The coupon could not be created.",
      };
    }
  });

export const updateCoupon = createServerFn({ method: "POST" })
  .validator(updateCouponSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: existing, error: readError } = await supabaseAdmin
        .from("coupons")
        .select("id, archived_at")
        .eq("id", data.id)
        .maybeSingle();
      if (readError || !existing) {
        return { ok: false as const, message: "That coupon no longer exists." };
      }
      if (existing.archived_at) {
        return { ok: false as const, message: "Archived coupons cannot be edited." };
      }
      await validateCouponLimits(data.id, data.usageLimit, data.perUserLimit);

      const replacement = data.code?.trim() ? await couponCodeFields(data.code) : null;
      const { data: updated, error } = await supabaseAdmin
        .from("coupons")
        .update({
          ...couponDatabaseValues(data),
          ...(replacement
            ? { code_hash: replacement.code_hash, code_hint: replacement.code_hint }
            : {}),
        })
        .eq("id", data.id)
        .is("archived_at", null)
        .select("id")
        .maybeSingle();
      if (error?.code === "23505") {
        return { ok: false as const, message: "A coupon with that code already exists." };
      }
      if (error || !updated) {
        console.error("[Admin] Coupon update failed", error?.code);
        return {
          ok: false as const,
          message: couponWriteErrorMessage(error, "The coupon could not be updated."),
        };
      }

      const coupon = await loadAdminCoupon(updated.id);
      if (!coupon) return { ok: false as const, message: "The coupon could not be loaded." };
      const auditEntry = await logAudit("coupon.updated", "coupon", coupon.id, {
        displayName: coupon.displayName,
        codeReplaced: Boolean(replacement),
        active: coupon.isActive,
      });
      return { ok: true as const, coupon, auditEntry };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "The coupon could not be updated.",
      };
    }
  });

export const setCouponActive = createServerFn({ method: "POST" })
  .validator(couponStateSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("coupons")
      .select("id, archived_at, ends_at")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !existing) {
      return { ok: false as const, message: "That coupon no longer exists." };
    }
    if (existing.archived_at) {
      return { ok: false as const, message: "Archived coupons cannot be reactivated." };
    }
    if (data.active && existing.ends_at && new Date(existing.ends_at).getTime() <= Date.now()) {
      return { ok: false as const, message: "Update the expired schedule before activation." };
    }

    const { data: changed, error } = await supabaseAdmin
      .from("coupons")
      .update({ is_active: data.active })
      .eq("id", data.id)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    if (error || !changed) {
      return { ok: false as const, message: "The coupon status could not be updated." };
    }
    const coupon = await loadAdminCoupon(changed.id);
    if (!coupon) return { ok: false as const, message: "The coupon could not be loaded." };
    const auditEntry = await logAudit(
      data.active ? "coupon.activated" : "coupon.deactivated",
      "coupon",
      coupon.id,
      { displayName: coupon.displayName },
    );
    return { ok: true as const, coupon, auditEntry };
  });

export const deleteCoupon = createServerFn({ method: "POST" })
  .validator(couponIdSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: outcome, error } = await supabaseAdmin.rpc("admin_delete_or_archive_coupon", {
      p_coupon_id: data.id,
    });
    if (error || (outcome !== "deleted" && outcome !== "archived")) {
      console.error("[Admin] Coupon delete/archive failed", error?.code);
      return { ok: false as const, message: "The coupon could not be deleted or archived." };
    }
    const coupon = outcome === "archived" ? await loadAdminCoupon(data.id) : null;
    const auditEntry = await logAudit(
      outcome === "deleted" ? "coupon.deleted" : "coupon.archived",
      "coupon",
      data.id,
      { outcome },
    );
    return { ok: true as const, id: data.id, outcome, coupon, auditEntry };
  });

export const updateSponsorInquiry = createServerFn({ method: "POST" })
  .validator(sponsorUpdateSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("sponsor_inquiries")
      .select("id, status, last_contacted_at")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !existing) {
      return { ok: false as const, message: "That sponsor enquiry no longer exists." };
    }

    const contactedStatuses = new Set(["contacted", "in_discussion", "confirmed", "declined"]);
    const { data: inquiry, error } = await supabaseAdmin
      .from("sponsor_inquiries")
      .update({
        status: data.status,
        admin_notes: data.adminNotes || null,
        last_contacted_at:
          contactedStatuses.has(data.status) && existing.status !== data.status
            ? new Date().toISOString()
            : existing.last_contacted_at,
      })
      .eq("id", data.id)
      .select("*")
      .maybeSingle();
    if (error || !inquiry) {
      return { ok: false as const, message: "The sponsor enquiry could not be updated." };
    }

    const auditEntry = await logAudit("sponsor.updated", "sponsor", inquiry.id, {
      previousStatus: existing.status,
      status: inquiry.status,
      notesPresent: Boolean(inquiry.admin_notes),
    });
    return { ok: true as const, inquiry, auditEntry };
  });

export const deleteSponsorInquiry = createServerFn({ method: "POST" })
  .validator(sponsorIdSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: deleted, error } = await supabaseAdmin
      .from("sponsor_inquiries")
      .delete()
      .eq("id", data.id)
      .select("id, organisation, status")
      .maybeSingle();
    if (error || !deleted) {
      return { ok: false as const, message: "The sponsor enquiry could not be deleted." };
    }

    const auditEntry = await logAudit("sponsor.deleted", "sponsor", deleted.id, {
      organisation: deleted.organisation,
      status: deleted.status,
    });
    return { ok: true as const, id: deleted.id, auditEntry };
  });

export const publishAnnouncement = createServerFn({ method: "POST" })
  .validator(announcementSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }
    if (data.endsAt && new Date(data.endsAt).getTime() <= Date.now()) {
      return { ok: false as const, message: "The expiry time must be in the future." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: deactivateError } = await supabaseAdmin
      .from("site_announcements")
      .update({ is_active: false })
      .eq("is_active", true);
    if (deactivateError) {
      console.error("[Admin] Unable to deactivate earlier announcements", deactivateError);
      return { ok: false as const, message: "The website message could not be published." };
    }

    const { data: announcement, error } = await supabaseAdmin
      .from("site_announcements")
      .insert({
        message: data.message,
        tone: data.tone,
        link_label: data.linkLabel || null,
        link_url: data.linkUrl || null,
        ends_at: data.endsAt || null,
        is_active: true,
      })
      .select("*")
      .single();
    if (error || !announcement) {
      console.error("[Admin] Unable to publish announcement", error);
      return { ok: false as const, message: "The website message could not be published." };
    }

    const auditEntry = await logAudit("announcement.published", "announcement", announcement.id, {
      tone: announcement.tone,
    });
    return { ok: true as const, announcement, auditEntry };
  });

export const setAnnouncementActive = createServerFn({ method: "POST" })
  .validator(announcementStateSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.active) {
      const { error } = await supabaseAdmin
        .from("site_announcements")
        .update({ is_active: false })
        .neq("id", data.id)
        .eq("is_active", true);
      if (error)
        return { ok: false as const, message: "The website message could not be updated." };
    }

    const { data: announcement, error } = await supabaseAdmin
      .from("site_announcements")
      .update({ is_active: data.active })
      .eq("id", data.id)
      .select("*")
      .maybeSingle();
    if (error || !announcement) {
      return { ok: false as const, message: "The website message could not be updated." };
    }

    const auditEntry = await logAudit(
      data.active ? "announcement.activated" : "announcement.deactivated",
      "announcement",
      announcement.id,
    );
    return { ok: true as const, announcement, auditEntry };
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .validator(announcementIdSchema)
  .handler(async ({ data }) => {
    protectPrivateResponse();
    if (!isTrustedAdminRequest() || !(await hasAdminSession())) {
      return { ok: false as const, message: "Your admin session has expired." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: deleted, error } = await supabaseAdmin
      .from("site_announcements")
      .delete()
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error || !deleted) {
      return { ok: false as const, message: "The website message could not be deleted." };
    }

    const auditEntry = await logAudit("announcement.deleted", "announcement", deleted.id);
    return { ok: true as const, id: deleted.id, auditEntry };
  });
