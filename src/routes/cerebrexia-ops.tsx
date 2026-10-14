import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeIndianRupee,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  Handshake,
  KeyRound,
  LayoutDashboard,
  ListFilter,
  LockKeyhole,
  LogOut,
  Mail,
  MessageCircle,
  Megaphone,
  Percent,
  ReceiptIndianRupee,
  RefreshCw,
  Search,
  Send,
  ServerCog,
  ShieldCheck,
  TicketCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";

import { PageShell } from "@/components/site/PageShell";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { SponsorManager } from "@/components/admin/SponsorManager";
import { AccountManager } from "@/components/admin/AccountManager";
import { StaffManager } from "@/components/admin/StaffManager";
import { useAdminPage } from "@/components/admin/useAdminPage";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { AdminOverviewAnalytics } from "@/components/admin/AdminOverviewAnalytics";
import { AuditRecord } from "@/components/admin/AuditRecord";
import { auditSearchQuery, auditTarget } from "@/components/admin/audit-presentation";
import { canEnableMessage, messageDisplayStatus } from "@/components/admin/message-presentation";
import {
  localOperationsMessages,
  localOperationsRegistrations,
} from "@/components/admin/local-operations-fixtures";
import { csvCell } from "@/lib/admin-records";
import "@/components/admin/operations-workspace.css";
import {
  approveVerifiedRazorpayPayment,
  confirmCashPayment,
  createCoupon,
  deleteCoupon,
  deleteAnnouncement,
  deleteRegistration,
  dryRunAdminCoupon,
  getAdminDashboard,
  getAdminRegistrationPage,
  getAdminNotificationPage,
  getAdminAuditPage,
  getAdminTotals,
  loginAdmin,
  logoutAdmin,
  publishAnnouncement,
  retryRegistrationNotification,
  setCouponActive,
  setAnnouncementActive,
  type AdminCoupon,
  updateCoupon,
} from "@/lib/admin.functions";
import {
  completeAdminPasswordReset,
  requestAdminPasswordReset,
  verifyAdminPasswordResetOtp,
} from "@/lib/admin-recovery.functions";
import {
  parseRegistrationEventSnapshots,
  registrationSubtotal,
} from "@/lib/registration-event-snapshots";
import {
  couponDateTimeLocal,
  couponDateTimeLocalToIso,
  couponDateTimeParts,
  couponIsoToDateTimeLocal,
  defaultComplimentaryExpiryLocal,
  validateCouponSchedule,
  type CouponDateTimeParts,
  type CouponMeridiem,
} from "@/lib/coupon-schedule";

export const Route = createFileRoute("/cerebrexia-ops")({
  validateSearch: z.object({
    registration: z
      .string()
      .regex(/^CRB\d{2}-[A-Z0-9]{6}$/)
      .optional(),
    preview: z.literal("dashboard").optional(),
    section: z.enum(["team", "audit", "system"]).optional(),
  }),
  head: () => ({
    meta: [
      { title: "Organiser Operations | CEREBREXIA" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  loaderDeps: ({ search }) => ({ preview: search.preview }),
  loader: ({ deps }) =>
    import.meta.env.DEV && deps.preview === "dashboard"
      ? createAdminPreviewData()
      : getAdminDashboard(),
  component: AdminPage,
});

type AdminData = Extract<Awaited<ReturnType<typeof getAdminDashboard>>, { state: "ready" }>;
type Registration = AdminData["registrations"][number];
type Announcement = AdminData["announcements"][number];
type AuditEntry = AdminData["auditLog"][number];
type Notification = AdminData["notifications"][number];
type CouponRecord = AdminCoupon;
type CouponFormState = {
  code: string;
  displayName: string;
  description: string;
  discountType: "fixed" | "percent";
  discountValue: string;
  maximumDiscount: string;
  minimumSubtotal: string;
  usageLimit: string;
  perUserLimit: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
};
type AdminSection =
  | "overview"
  | "staff"
  | "accounts"
  | "registrations"
  | "sponsors"
  | "coupons"
  | "messages"
  | "delivery"
  | "audit"
  | "system";

function createAdminPreviewData(): AdminData {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const baseCoupon = {
    description: null,
    maximumDiscount: null,
    minimumSubtotal: 0,
    perUserLimit: 1,
    archivedAt: null,
    createdAt: yesterday,
    updatedAt: now.toISOString(),
    reservedCount: 2,
    redeemedCount: 18,
    refundedCount: 0,
    accountedCount: 20,
    maxUserCount: 1,
    endsSoon: false,
  } satisfies Partial<CouponRecord>;
  return {
    state: "ready",
    overview: {
      registrations: 124,
      paid: 84,
      pending: 23,
      failed: 9,
      demo: 8,
      cashDue: 0,
      recordedRevenue: 88726,
      sponsors: 0,
      newSponsors: 0,
      notifications: 0,
      deliveryPending: 0,
      deliveryFailed: 0,
      deliverySent: 0,
      auditEntries: 1,
      analytics: {
        generatedAt: now.toISOString(),
        timezone: "Asia/Kolkata",
        windowDays: 30,
        accounts: 120,
        signedInAccounts: 88,
        profiles: 102,
        registeredAccounts: 90,
        paidPurchasers: 68,
        paidRegistrations: 74,
        complimentaryRegistrations: 10,
        undatedPaidRegistrations: 0,
        delivery: {
          pending: 0,
          processing: 0,
          failed: 0,
          sent: 24,
          delivered: 24,
          bounced: 0,
          complained: 0,
        },
        daily: Array.from({ length: 30 }, (_, index) => ({
          date: new Date(now.getTime() + 5.5 * 60 * 60 * 1000 - (29 - index) * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10),
          accounts: (index % 5) + 2,
          registrations: (index % 4) + 1,
          paidRegistrations: index % 3,
          complimentaryRegistrations: index % 7 === 0 ? 1 : 0,
          revenue: (index % 3) * 1199,
        })),
      },
      analyticsUnavailableReason: null,
    },
    registrations: localOperationsRegistrations(now.toISOString()),
    announcements: localOperationsMessages(now.getTime()),
    auditLog: [
      {
        id: "20000000-0000-4000-8000-000000000001",
        action: "coupon.updated",
        target_type: "coupon",
        target_id: "30000000-0000-4000-8000-000000000001",
        details: {
          preview: true,
          displayName: "Delegate launch offer",
          codeReplaced: false,
          active: true,
        },
        created_at: yesterday,
      },
    ],
    notifications: [],
    coupons: [
      {
        ...baseCoupon,
        id: "30000000-0000-4000-8000-000000000001",
        codeHint: "CER…26",
        displayName: "Delegate launch offer",
        description: "Public launch pricing for the full Delegate Pass.",
        discountType: "percent",
        discountValue: 10,
        usageLimit: 250,
        startsAt: yesterday,
        endsAt: nextWeek,
        isActive: true,
        remainingCapacity: 230,
        utilisationPercent: 8,
        operationalStatus: "working",
        healthReason: "Working and eligible for secure checkout validation.",
        status: "active",
      },
      {
        ...baseCoupon,
        id: "30000000-0000-4000-8000-000000000002",
        codeHint: "VIP…00",
        displayName: "Complimentary preview",
        description: "Short-lived organiser-approved complimentary access.",
        discountType: "percent",
        discountValue: 100,
        usageLimit: 20,
        startsAt: yesterday,
        endsAt: tomorrow,
        isActive: true,
        reservedCount: 1,
        redeemedCount: 2,
        accountedCount: 3,
        remainingCapacity: 17,
        utilisationPercent: 15,
        endsSoon: true,
        operationalStatus: "working",
        healthReason: "Working now, but its schedule ends within 72 hours.",
        status: "active",
      },
      {
        ...baseCoupon,
        id: "30000000-0000-4000-8000-000000000003",
        codeHint: "OLD…99",
        displayName: "Expired campaign",
        description: "An ended campaign retained for an accurate coupon history.",
        discountType: "fixed",
        discountValue: 199,
        usageLimit: 100,
        startsAt: yesterday,
        endsAt: yesterday,
        isActive: true,
        remainingCapacity: 80,
        utilisationPercent: 20,
        operationalStatus: "not_working",
        healthReason: "Expired; update its schedule before activation.",
        status: "expired",
      },
    ],
    sponsorInquiries: [],
    systemHealth: {
      generatedAt: now.toISOString(),
      checks: [
        {
          id: "database",
          label: "Database and coupon aggregates",
          status: "operational",
          detail: "Private database queries and bounded coupon metrics completed successfully.",
        },
        {
          id: "turnstile",
          label: "Cloudflare Turnstile",
          status: "operational",
          detail: "Server verification is configured for protected public forms.",
        },
        {
          id: "authentication",
          label: "Google sign-in and profiles",
          status: "attention",
          detail:
            "Confirm the Google provider toggle and redirect URLs in Supabase after any domain change.",
        },
        {
          id: "razorpay",
          label: "Razorpay payments",
          status: "attention",
          detail: "Configuration is incomplete; no secret value is exposed here.",
        },
        {
          id: "email",
          label: "Transactional email",
          status: "operational",
          detail: "Delegate and organiser email delivery is configured through the server queue.",
        },
      ],
      delivery: {
        pending: 0,
        processing: 0,
        failed: 0,
        sent: 24,
        pendingIncludesProcessing: false,
      },
    },
    dataScope: {
      registrations: { loaded: 0, total: 0, truncated: false },
      sponsors: { loaded: 0, total: 0, truncated: false },
      notifications: { loaded: 0, limit: 150, truncated: false },
    },
  } as AdminData;
}

const adminSections: Array<{
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "accounts", label: "Accounts", icon: Users },
  { id: "staff", label: "Team & Entry", icon: ShieldCheck },
  { id: "registrations", label: "Registrations", icon: Users },
  { id: "sponsors", label: "Sponsors", icon: Handshake },
  { id: "coupons", label: "Coupons", icon: Percent },
  { id: "messages", label: "Website messages", icon: Megaphone },
  { id: "delivery", label: "Email deliveries", icon: Activity },
  { id: "audit", label: "Audit log", icon: ShieldCheck },
  { id: "system", label: "System health", icon: ServerCog },
];

const inputClass =
  "min-h-11 min-w-0 max-w-full w-full rounded-lg border border-border bg-background/80 px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_18%,transparent)]";

function AdminPage() {
  const dashboard = Route.useLoaderData();
  const [authenticatedData, setAuthenticatedData] = useState<AdminData | null>(null);

  if (authenticatedData) {
    return (
      <RegistrationDashboard
        data={authenticatedData}
        onSignOut={() => setAuthenticatedData(null)}
      />
    );
  }

  if (dashboard.state === "needs_configuration") {
    return (
      <PageShell
        eyebrow="Private administration"
        title="Administration unavailable"
        description="The private dashboard is not fully configured. An organiser must complete the secure server setup before it can be used."
      >
        <div className="rounded-xl border border-primary/40 bg-card p-6 text-sm text-muted-foreground">
          No registration data or configuration details have been exposed.
        </div>
      </PageShell>
    );
  }

  if (dashboard.state === "logged_out") {
    return (
      <AdminLogin
        onAuthenticated={(data) => setAuthenticatedData({ state: "ready", ...data } as AdminData)}
      />
    );
  }

  if (dashboard.state === "error") {
    return (
      <PageShell
        eyebrow="Private administration"
        title="Dashboard unavailable"
        description={dashboard.message}
      >
        <p className="rounded-xl border border-primary/40 bg-card p-6 text-sm text-muted-foreground">
          Try again shortly. The error has been recorded without exposing private registration data.
        </p>
      </PageShell>
    );
  }

  return <RegistrationDashboard data={dashboard} />;
}

function AdminLogin({
  onAuthenticated,
}: {
  onAuthenticated: (data: Omit<AdminData, "state">) => void;
}) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [recovering, setRecovering] = useState(false);

  if (recovering) {
    return <AdminRecovery onReturnToSignIn={() => setRecovering(false)} />;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const result = await loginAdmin({ data: { password } });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setPassword("");
      onAuthenticated({
        overview: result.overview,
        registrations: result.registrations,
        announcements: result.announcements,
        auditLog: result.auditLog,
        notifications: result.notifications,
        coupons: result.coupons,
        sponsorInquiries: result.sponsorInquiries,
        systemHealth: result.systemHealth,
        dataScope: result.dataScope,
      });
    } catch {
      setMessage("Sign-in could not be completed. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      eyebrow="Private administration"
      title="Organiser sign in"
      description="Authorised CEREBREXIA organisers only. Sign-in attempts are rate-limited and audited."
    >
      <form
        onSubmit={submit}
        className="mx-auto max-w-md rounded-2xl border border-border bg-card p-7"
      >
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-muted-foreground">
          <ShieldCheck size={18} className="shrink-0 text-emerald-500" />
          Private data is returned only after server-side authentication.
        </div>
        <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Admin password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className={`mt-2 ${inputClass}`}
          />
        </label>
        {message && (
          <p role="alert" className="mt-4 text-sm text-primary">
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60"
        >
          {saving ? <LoadingOrb /> : null}
          {saving ? "Signing in…" : "Sign in securely"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMessage("");
            setPassword("");
            setRecovering(true);
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <KeyRound size={16} /> Forgot password?
        </button>
      </form>
    </PageShell>
  );
}

function AdminRecovery({ onReturnToSignIn }: { onReturnToSignIn: () => void }) {
  const [step, setStep] = useState<"request" | "verify" | "reset" | "complete">("request");
  const [challengeId, setChallengeId] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function requestCode() {
    setSaving(true);
    setMessage("");
    try {
      const result = await requestAdminPasswordReset();
      setChallengeId(result.challengeId);
      setOtp("");
      setStep("verify");
      setMessage(result.message);
    } catch {
      setMessage("Recovery could not be started. Please try again shortly.");
    } finally {
      setSaving(false);
    }
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const result = await verifyAdminPasswordResetOtp({
        data: { challengeId, otp: otp.trim() },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setResetToken(result.resetToken);
      setOtp("");
      setStep("reset");
    } catch {
      setMessage("That code is invalid or has expired. Request a new code if needed.");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    if (newPassword !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const result = await completeAdminPasswordReset({
        data: { challengeId, resetToken, newPassword },
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setResetToken("");
      setStep("complete");
      setMessage(result.message);
    } catch {
      setMessage("This reset session is invalid or has expired. Request a new code.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageShell
      eyebrow="Protected organiser recovery"
      title={
        step === "request"
          ? "Recover organiser access"
          : step === "verify"
            ? "Enter the one-time code"
            : step === "reset"
              ? "Create a new password"
              : "Password updated"
      }
      description="Recovery is delivered only to the private address configured on the server. Account details are never shown here."
    >
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-7">
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-xs text-muted-foreground">
          <LockKeyhole size={18} className="shrink-0 text-primary" />
          Codes expire after 10 minutes, work once and are protected by attempt limits.
        </div>

        {step === "request" && (
          <div>
            <p className="text-sm leading-6 text-muted-foreground">
              Request a private one-time code. For security, this page always gives the same
              response and never reveals the recovery address.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={requestCode}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60"
            >
              {saving ? <LoadingOrb /> : null}
              {saving ? "Requesting…" : "Send one-time code"}
            </button>
          </div>
        )}

        {step === "verify" && (
          <form onSubmit={verifyCode}>
            <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Eight-digit code
              <input
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 8))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                minLength={8}
                maxLength={8}
                required
                autoFocus
                className={`mt-2 text-center font-mono text-xl tracking-[0.28em] ${inputClass}`}
              />
            </label>
            <button
              type="submit"
              disabled={saving || otp.length !== 8}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60"
            >
              {saving ? <LoadingOrb /> : null}
              {saving ? "Checking…" : "Verify code"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={requestCode}
              className="mt-3 w-full rounded-lg px-5 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60"
            >
              Send a new code
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={resetPassword}>
            <p className="mb-5 text-sm leading-6 text-muted-foreground">
              Use at least 16 characters with uppercase and lowercase letters, a number and a
              symbol.
            </p>
            <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              New password
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={16}
                maxLength={200}
                required
                autoFocus
                className={`mt-2 ${inputClass}`}
              />
            </label>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Confirm new password
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={16}
                maxLength={200}
                required
                className={`mt-2 ${inputClass}`}
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60"
            >
              {saving ? <LoadingOrb /> : null}
              {saving ? "Updating…" : "Update password securely"}
            </button>
          </form>
        )}

        {step === "complete" && (
          <div>
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-sm text-muted-foreground">
              <Check size={18} className="mt-0.5 shrink-0 text-emerald-500" />
              All earlier organiser sessions have been invalidated.
            </div>
            <button
              type="button"
              onClick={onReturnToSignIn}
              className="mt-5 w-full rounded-lg bg-primary px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground"
            >
              Return to sign in
            </button>
          </div>
        )}

        {message && (
          <p role="status" className="mt-4 text-sm leading-6 text-primary">
            {message}
          </p>
        )}

        {step !== "complete" && (
          <button
            type="button"
            onClick={onReturnToSignIn}
            className="mt-4 w-full rounded-lg px-5 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Back to sign in
          </button>
        )}
      </div>
    </PageShell>
  );
}

function AdminWorkspaceHeader({
  previewMode,
  refreshing,
  lastRefreshedAt,
  onRefresh,
  onSignOut,
}: {
  previewMode: boolean;
  refreshing: boolean;
  lastRefreshedAt: Date;
  onRefresh: () => void;
  onSignOut: () => void;
}) {
  return (
    <section className="ops-workspace-header relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/8 px-3 py-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-emerald-500">
            <ShieldCheck size={14} aria-hidden="true" />{" "}
            {previewMode ? "Local preview · sample records" : "Authenticated organiser session"}
          </span>
          <h2 className="mt-4 font-display text-3xl text-foreground sm:text-4xl">
            Workspace status
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Private data and mutations remain behind authenticated server functions. Last refreshed{" "}
            <time suppressHydrationWarning>{formatTime(lastRefreshedAt)}</time>.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background/45 px-4 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-foreground transition hover:border-primary/50 disabled:opacity-60"
          >
            {refreshing ? <LoadingOrb /> : <RefreshCw size={15} />}
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            disabled={previewMode}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background/45 px-4 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          >
            <LogOut size={15} aria-hidden="true" /> Sign out all organisers
          </button>
        </div>
      </div>
    </section>
  );
}

function AdminSectionNavigation({
  active,
  registrations,
  sponsors,
  coupons,
  messages,
  deliveryIssues,
  onChange,
}: {
  active: AdminSection;
  registrations: number;
  sponsors: number;
  coupons: number;
  messages: number;
  deliveryIssues: number;
  onChange: (section: AdminSection) => void;
}) {
  function countFor(section: AdminSection) {
    if (section === "registrations") return registrations;
    if (section === "sponsors") return sponsors;
    if (section === "coupons") return coupons;
    if (section === "messages") return messages;
    if (section === "delivery") return deliveryIssues;
    return null;
  }

  return (
    <nav aria-label="Admin dashboard sections" className="ops-section-navigation">
      {[
        { label: "People & access", ids: ["overview", "registrations", "accounts", "staff"] },
        { label: "Festival operations", ids: ["sponsors", "coupons", "messages", "delivery"] },
        { label: "Monitoring", ids: ["audit", "system"] },
      ].map((group) => (
        <div className="ops-nav-group" key={group.label}>
          <p>{group.label}</p>
          <div className="ops-nav-items">
            {group.ids
              .map((id) => adminSections.find((section) => section.id === id)!)
              .map((section) => {
                const Icon = section.icon;
                const selected = active === section.id;
                const count = countFor(section.id);
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={selected ? "page" : undefined}
                    onClick={() => onChange(section.id)}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-[0.58rem] font-semibold uppercase tracking-[0.13em] transition sm:px-4 ${
                      selected
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-secondary/65 hover:text-foreground"
                    }`}
                  >
                    <Icon size={17} aria-hidden="true" />{" "}
                    <span className="ops-nav-label">{section.label}</span>
                    {count !== null ? (
                      <span
                        className={`ops-nav-count rounded-full px-2 py-0.5 text-[0.52rem] ${
                          selected ? "bg-background/20" : "bg-secondary text-foreground"
                        }`}
                      >
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function OverviewDashboard({
  overview,
  registrations,
  announcements,
  deliveryFailed: deliveryFailures,
  deliveryWaiting: deliveryPending,
  failed,
  cashDue,
  onNavigate,
  onViewRegistration,
}: {
  overview: AdminData["overview"];
  registrations: Registration[];
  announcements: Announcement[];
  deliveryFailed: number;
  deliveryWaiting: number;
  failed: number;
  cashDue: number;
  onNavigate: (section: AdminSection) => void;
  onViewRegistration: (row: Registration) => void;
}) {
  const activeAnnouncement = announcements.find((item) => messageDisplayStatus(item) === "Live");

  return (
    <div className="mt-6 space-y-6">
      <section aria-labelledby="overview-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-primary">
              Live overview
            </p>
            <h2 id="overview-heading" className="mt-2 font-display text-3xl text-foreground">
              Festival at a glance
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Whole-database totals · demo bookings excluded from revenue
          </p>
        </div>

        <AdminOverviewAnalytics overview={overview} />
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <MetricCard
            icon={AlertTriangle}
            label="Needs attention"
            value={String(failed + deliveryFailures)}
            detail={`${failed} failed payment · ${deliveryFailures} delivery`}
            tone={failed + deliveryFailures ? "warning" : "muted"}
          />
          <MetricCard
            icon={ReceiptIndianRupee}
            label="Legacy cash pending"
            value={formatMoney(cashDue)}
            detail="Requires manual receipt confirmation"
            tone="muted"
          />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(20rem,0.65fr)]">
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-primary">
                Latest delegates
              </p>
              <h3 className="mt-2 font-display text-2xl text-foreground">Recent registrations</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("registrations")}
              className="inline-flex items-center gap-1.5 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-accent"
            >
              View all <ArrowRight size={14} />
            </button>
          </div>
          <div className="mt-4 divide-y divide-border/70">
            {registrations.slice(0, 6).map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onViewRegistration(row)}
                className="grid w-full gap-3 py-4 text-left transition hover:bg-secondary/25 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:px-2"
              >
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-foreground">
                    {row.full_name}
                  </strong>
                  <span className="mt-1 block truncate font-mono text-[0.62rem] text-primary">
                    {row.delegate_id} · {row.college}
                  </span>
                </span>
                <PaymentBadge
                  status={row.payment_status}
                  demo={row.payment_status === "test_paid" && row.payment_method === "not_required"}
                />
                <span className="text-xs text-muted-foreground">{formatDate(row.created_at)}</span>
              </button>
            ))}
            {!registrations.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {overview.registrations > 0
                  ? "No recent records in this loaded view. Open Registrations for the full list."
                  : "No registrations have arrived yet."}
              </p>
            ) : null}
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Activity size={18} />
              </span>
              <button
                type="button"
                onClick={() => onNavigate("delivery")}
                className="text-[0.56rem] font-semibold uppercase tracking-[0.14em] text-accent"
              >
                Open queue
              </button>
            </div>
            <h3 className="mt-4 font-display text-2xl text-foreground">Delivery health</h3>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <OverviewFact label="Pending" value={String(deliveryPending)} />
              <OverviewFact
                label="Failed"
                value={String(deliveryFailures)}
                danger={deliveryFailures > 0}
              />
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
                <Megaphone size={18} />
              </span>
              <button
                type="button"
                onClick={() => onNavigate("messages")}
                className="text-[0.56rem] font-semibold uppercase tracking-[0.14em] text-accent"
              >
                Manage
              </button>
            </div>
            <h3 className="mt-4 font-display text-2xl text-foreground">Website message</h3>
            {activeAnnouncement ? (
              <>
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground">
                  {activeAnnouncement.message}
                </p>
                <p className="mt-2 text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Live · {activeAnnouncement.tone}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No website message is currently within its publication window.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  detail: string;
  tone: "primary" | "success" | "warning" | "muted";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-500/25 text-emerald-500"
      : tone === "warning"
        ? "border-amber-500/30 text-amber-500"
        : tone === "primary"
          ? "border-primary/30 text-primary"
          : "border-border text-muted-foreground";
  return (
    <article className={`rounded-2xl border bg-card p-5 ${toneClass}`}>
      <Icon size={19} />
      <p className="mt-5 text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 break-words font-display text-3xl text-foreground">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{detail}</p>
    </article>
  );
}

function OverviewFact({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/45 p-3">
      <dt className="text-[0.54rem] uppercase tracking-[0.15em] text-muted-foreground">{label}</dt>
      <dd className={`mt-1 font-display text-2xl ${danger ? "text-amber-500" : "text-foreground"}`}>
        {value}
      </dd>
    </div>
  );
}

function RegistrationManager({
  filtered,
  totalRecords,
  query,
  paymentFilter,
  methodFilter,
  updatingPayment,
  onQueryChange,
  onPaymentFilterChange,
  onMethodFilterChange,
  onMarkPaid,
  onDelete,
  onView,
  previewMode,
  revision,
}: {
  filtered: Registration[];
  totalRecords: number;
  query: string;
  paymentFilter: string;
  methodFilter: string;
  updatingPayment: string | null;
  onQueryChange: (value: string) => void;
  onPaymentFilterChange: (value: string) => void;
  onMethodFilterChange: (value: string) => void;
  onMarkPaid: (row: Registration) => void;
  onDelete: (row: Registration) => void;
  onView: (row: Registration) => void;
  previewMode: boolean;
  revision: string;
}) {
  const result = useAdminPage({
    fetchPage: getAdminRegistrationPage,
    initialRecords: filtered,
    query,
    status: paymentFilter,
    method: methodFilter,
    previewMode,
    revision,
  });
  const { page: safePage, pageCount, pageSize, setPage, records: pageRows } = result;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  async function exportAllMatching() {
    setExporting(true);
    setExportError("");
    try {
      const exportRows: Registration[] = [];
      const before = new Date().toISOString();
      let cursor: { cursorCreated: string; cursorId: string } | undefined;
      if (previewMode) exportRows.push(...filtered);
      else
        for (let chunk = 0; chunk < 250; chunk += 1) {
          const next = await getAdminRegistrationPage({
            data: {
              query,
              status: paymentFilter,
              method: methodFilter,
              page: 1,
              pageSize: 200,
              before,
              ...cursor,
            },
          });
          if (next.total > 50000)
            throw new Error("Narrow the filters to at most 50,000 records for one export.");
          exportRows.push(...next.records);
          if (next.records.length < 200) break;
          const last = next.records.at(-1)!;
          cursor = { cursorCreated: last.created_at, cursorId: last.id };
        }
      downloadCsv(exportRows);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "Export failed. Retry without changing any records.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="mt-6" aria-labelledby="registrations-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-primary">
            Delegates
          </p>
          <h2 id="registrations-heading" className="mt-2 font-display text-3xl text-foreground">
            Registration records
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Search, inspect, contact and safely manage each personal Delegate Pass.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void exportAllMatching()}
          disabled={exporting || result.loading || !result.total}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-accent/50 px-4 text-xs font-semibold uppercase tracking-[0.16em] text-accent disabled:opacity-50"
        >
          {exporting ? <LoadingOrb /> : <Download size={15} />}{" "}
          {exporting ? "Preparing full export…" : "Export all matching records"}
        </button>
      </div>

      {exportError && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {exportError}
        </p>
      )}

      <div className="mt-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-2 text-[0.56rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <ListFilter size={15} className="text-primary" /> Search and filters
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(16rem,1fr)_repeat(2,minmax(10rem,auto))]">
          <label className="relative block md:col-span-2 xl:col-span-1">
            <span className="sr-only">Search registrations</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search every record: ID, name, contact, college, event, year or city"
              maxLength={120}
              className={`${inputClass} pl-11`}
            />
          </label>
          <FilterSelect
            label="Payment status"
            value={paymentFilter}
            onChange={onPaymentFilterChange}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="test_paid">Demo / test paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </FilterSelect>
          <FilterSelect label="Payment method" value={methodFilter} onChange={onMethodFilterChange}>
            <option value="all">All methods</option>
            <option value="cash">Cash at entry (legacy)</option>
            <option value="razorpay">Razorpay</option>
            <option value="not_required">Complimentary / demo</option>
          </FilterSelect>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>
          Showing {pageRows.length ? (safePage - 1) * pageSize + 1 : 0}–
          {Math.min(safePage * pageSize, result.total)} of {result.total} matching records ·{" "}
          {totalRecords} total
        </p>
        {pageCount > 1 ? (
          <span>
            Page {safePage} of {pageCount}
          </span>
        ) : null}
      </div>

      <AdminPagination {...result} onPage={setPage} onRetry={result.reload} />

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:hidden">
        {pageRows.map((row) => (
          <RegistrationCard
            key={row.id}
            row={row}
            updating={updatingPayment === row.delegate_id}
            onMarkPaid={onMarkPaid}
            onDelete={onDelete}
            onView={onView}
          />
        ))}
      </div>

      <p className="ops-scroll-hint hidden xl:block">
        Select a delegate to view the full record. Scroll horizontally if needed.
      </p>
      <div
        className="ops-registration-table mt-4 hidden overflow-x-auto rounded-2xl border border-border bg-card xl:block"
        tabIndex={0}
        role="region"
        aria-label="Registration records table"
      >
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="border-b border-border bg-secondary/40 text-[0.56rem] uppercase tracking-[0.16em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Delegate</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {pageRows.map((row) => (
              <RegistrationTableRow
                key={row.id}
                row={row}
                updating={updatingPayment === row.delegate_id}
                onMarkPaid={onMarkPaid}
                onDelete={onDelete}
                onView={onView}
              />
            ))}
          </tbody>
        </table>
      </div>

      {!result.loading && !result.error && !result.total ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No registrations match the current search and filters.
        </p>
      ) : null}

      {pageCount > 1 ? (
        <div className="mt-5 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={result.loading || safePage <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-xs text-foreground disabled:opacity-40"
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <button
            type="button"
            disabled={result.loading || safePage >= pageCount}
            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-xs text-foreground disabled:opacity-40"
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      ) : null}
    </section>
  );
}

function emptyCouponForm(): CouponFormState {
  return {
    code: "",
    displayName: "",
    description: "",
    discountType: "fixed",
    discountValue: "",
    maximumDiscount: "",
    minimumSubtotal: "",
    usageLimit: "",
    perUserLimit: "1",
    startsAt: "",
    endsAt: "",
    isActive: true,
  };
}

function CouponManager({
  coupons,
  previewMode,
  onCouponsChange,
  onAudit,
  onNotice,
}: {
  coupons: CouponRecord[];
  previewMode: boolean;
  onCouponsChange: React.Dispatch<React.SetStateAction<CouponRecord[]>>;
  onAudit: (entry: AuditEntry | null) => void;
  onNotice: (message: string) => void;
}) {
  const [form, setForm] = useState<CouponFormState>(emptyCouponForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CouponRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CouponRecord | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createdCode, setCreatedCode] = useState<{ name: string; code: string } | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [formError, setFormError] = useState("");

  const visibleCoupons = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return coupons.filter(
      (coupon) =>
        (statusFilter === "all" || coupon.status === statusFilter) &&
        (!needle ||
          coupon.displayName.toLowerCase().includes(needle) ||
          coupon.codeHint.toLowerCase().includes(needle)),
    );
  }, [coupons, query, statusFilter]);
  const isComplimentaryCoupon =
    form.discountType === "percent" && Number(form.discountValue) === 100;

  function updateForm<Key extends keyof CouponFormState>(key: Key, value: CouponFormState[Key]) {
    setFormError("");
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateDiscountValue(value: string) {
    setFormError("");
    setForm((current) => {
      if (current.discountType !== "percent" || value !== "100") {
        return { ...current, discountValue: value };
      }
      return {
        ...current,
        discountValue: value,
        maximumDiscount: "",
        endsAt: current.endsAt || defaultComplimentaryExpiryLocal(),
      };
    });
  }

  function resetForm() {
    setEditorOpen(false);
    setEditing(null);
    setForm(emptyCouponForm());
    setFormError("");
  }

  function editCoupon(coupon: CouponRecord) {
    setEditorOpen(true);
    setEditing(coupon);
    setFormError("");
    setForm({
      code: "",
      displayName: coupon.displayName,
      description: coupon.description ?? "",
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      maximumDiscount: coupon.maximumDiscount === null ? "" : String(coupon.maximumDiscount),
      minimumSubtotal: coupon.minimumSubtotal ? String(coupon.minimumSubtotal) : "",
      usageLimit: coupon.usageLimit === null ? "" : String(coupon.usageLimit),
      perUserLimit: String(coupon.perUserLimit),
      startsAt: couponIsoToDateTimeLocal(coupon.startsAt),
      endsAt: couponIsoToDateTimeLocal(coupon.endsAt),
      isActive: coupon.isActive,
    });
  }

  useEffect(() => {
    if (!editorOpen) return;
    const editor = document.getElementById("coupon-editor");
    editor?.scrollIntoView({ behavior: "auto", block: "start" });
    editor?.querySelector<HTMLInputElement>("#coupon-display-name")?.focus({ preventScroll: true });
  }, [editorOpen, editing?.id]);

  async function saveCoupon(event: React.FormEvent) {
    event.preventDefault();
    if (previewMode) {
      onNotice("This is a local design preview. Coupon writes are intentionally disabled.");
      return;
    }
    const discountValue = Number(form.discountValue);
    const minimumSubtotal = form.minimumSubtotal ? Number(form.minimumSubtotal) : 0;
    const maximumDiscount =
      form.discountType === "percent" && form.maximumDiscount ? Number(form.maximumDiscount) : null;
    const usageLimit = form.usageLimit ? Number(form.usageLimit) : null;
    const perUserLimit = Number(form.perUserLimit);
    const complimentary = form.discountType === "percent" && discountValue === 100;
    const scheduleError = validateCouponSchedule({
      startsAt: form.startsAt,
      endsAt: form.endsAt,
      complimentary,
      active: form.isActive,
    });
    const startsAt = form.startsAt ? couponDateTimeLocalToIso(form.startsAt) : null;
    const endsAt = form.endsAt ? couponDateTimeLocalToIso(form.endsAt) : null;

    const valueError =
      !form.displayName.trim() ||
      (!editing && !form.code.trim()) ||
      !Number.isFinite(discountValue) ||
      discountValue <= 0 ||
      (form.discountType === "percent" && discountValue > 100) ||
      !Number.isFinite(minimumSubtotal) ||
      minimumSubtotal < 0 ||
      (maximumDiscount !== null && (!Number.isFinite(maximumDiscount) || maximumDiscount <= 0)) ||
      (usageLimit !== null && (!Number.isFinite(usageLimit) || usageLimit < 1)) ||
      !Number.isFinite(perUserLimit) ||
      perUserLimit < 1 ||
      (complimentary && maximumDiscount !== null);

    if (valueError || scheduleError) {
      const message =
        scheduleError ??
        (complimentary && maximumDiscount !== null
          ? "Remove the maximum discount cap from a 100% complimentary coupon."
          : "Review the coupon values. Every amount and limit must be a valid whole number.");
      setFormError(message);
      onNotice(message);
      return;
    }

    const common = {
      displayName: form.displayName.trim(),
      description: form.description.trim() || undefined,
      discountType: form.discountType,
      discountValue,
      maximumDiscount,
      minimumSubtotal,
      usageLimit,
      perUserLimit,
      startsAt,
      endsAt,
      isActive: form.isActive,
    };

    setSaving(true);
    setFormError("");
    onNotice("");
    try {
      const result = editing
        ? await updateCoupon({
            data: {
              id: editing.id,
              ...(form.code.trim() ? { code: form.code.trim().toUpperCase() } : {}),
              ...common,
            },
          })
        : await createCoupon({
            data: { code: form.code.trim().toUpperCase(), ...common },
          });
      if (!result.ok) {
        setFormError(result.message);
        onNotice(result.message);
        return;
      }
      onCouponsChange((current) => {
        const exists = current.some((coupon) => coupon.id === result.coupon.id);
        return exists
          ? current.map((coupon) => (coupon.id === result.coupon.id ? result.coupon : coupon))
          : [result.coupon, ...current];
      });
      onAudit(result.auditEntry);
      if (
        !editing &&
        "createdCode" in result &&
        typeof result.createdCode === "string" &&
        result.createdCode
      ) {
        setCreatedCode({ name: result.coupon.displayName, code: result.createdCode });
        setCodeCopied(false);
      }
      onNotice(editing ? "Coupon changes saved." : "Coupon created successfully.");
      resetForm();
    } catch {
      const message = "The coupon could not be saved. Please try again.";
      setFormError(message);
      onNotice(message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleCoupon(coupon: CouponRecord) {
    if (previewMode) {
      onNotice("This is a local design preview. Coupon writes are intentionally disabled.");
      return;
    }
    setActionId(coupon.id);
    onNotice("");
    try {
      const result = await setCouponActive({
        data: { id: coupon.id, active: !coupon.isActive },
      });
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onCouponsChange((current) =>
        current.map((item) => (item.id === result.coupon.id ? result.coupon : item)),
      );
      onAudit(result.auditEntry);
      onNotice(result.coupon.isActive ? "Coupon activated." : "Coupon paused.");
    } catch {
      onNotice("The coupon status could not be changed.");
    } finally {
      setActionId(null);
    }
  }

  async function removeCoupon(coupon: CouponRecord) {
    if (previewMode) {
      onNotice("This is a local design preview. Coupon writes are intentionally disabled.");
      return;
    }
    setActionId(coupon.id);
    onNotice("");
    try {
      const result = await deleteCoupon({ data: { id: coupon.id } });
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onCouponsChange((current) => {
        if (result.outcome === "deleted") return current.filter((item) => item.id !== result.id);
        if (!result.coupon) return current;
        return current.map((item) => (item.id === result.coupon?.id ? result.coupon : item));
      });
      onAudit(result.auditEntry);
      setDeleteTarget(null);
      onNotice(
        result.outcome === "deleted"
          ? "Unused coupon permanently deleted."
          : "Coupon archived because it has redemption history.",
      );
      if (editing?.id === coupon.id) resetForm();
    } catch {
      onNotice("The coupon could not be deleted or archived.");
    } finally {
      setActionId(null);
    }
  }

  async function copyCreatedCode() {
    if (!createdCode) return;
    try {
      await navigator.clipboard.writeText(createdCode.code);
      setCodeCopied(true);
    } catch {
      onNotice("Copy was blocked by the browser. Select the one-time code manually.");
    }
  }

  return (
    <section className="ops-coupon-manager mt-6" aria-labelledby="coupons-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-primary">
            Pricing controls
          </p>
          <h2 id="coupons-heading" className="mt-2 font-display text-3xl text-foreground">
            Coupon management
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Create scheduled fixed-value or percentage discounts. Coupon secrets are write-only;
            this dashboard displays only a masked hint after saving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-border bg-card px-3 py-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            {coupons.filter((coupon) => coupon.status === "active").length} active
          </span>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm(emptyCouponForm());
              setFormError("");
              setEditorOpen(true);
            }}
            aria-expanded={editorOpen}
            aria-controls="coupon-editor"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-foreground"
          >
            <TicketCheck size={16} aria-hidden="true" /> Create a coupon
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <CouponHealthMetric
          label="Working now"
          value={coupons.filter((coupon) => coupon.operationalStatus === "working").length}
          detail="Configuration is eligible; account limits are checked at checkout"
          tone="success"
        />
        <CouponHealthMetric
          label="Scheduled"
          value={coupons.filter((coupon) => coupon.operationalStatus === "scheduled").length}
          detail="Will open at the configured time"
          tone="scheduled"
        />
        <CouponHealthMetric
          label="Not working"
          value={coupons.filter((coupon) => coupon.operationalStatus === "not_working").length}
          detail="Paused, expired, exhausted or archived"
          tone="danger"
        />
      </div>

      {createdCode ? (
        <div className="mt-5 rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[0.56rem] font-semibold uppercase tracking-[0.17em] text-emerald-500">
                One-time coupon code · {createdCode.name}
              </p>
              <p className="mt-2 break-all font-mono text-lg font-semibold text-foreground">
                {createdCode.code}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Copy it now. For security, the full code is not stored in readable form and cannot
                be shown again.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => void copyCreatedCode()}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-[0.56rem] font-semibold uppercase tracking-[0.13em] text-white"
              >
                <Check size={14} /> {codeCopied ? "Copied" : "Copy code"}
              </button>
              <button
                type="button"
                onClick={() => setCreatedCode(null)}
                aria-label="Dismiss one-time coupon code"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="ops-coupon-layout mt-5 grid items-start gap-6 xl:grid-cols-[minmax(21rem,0.72fr)_minmax(0,1.28fr)]">
        {editorOpen ? (
          <form
            id="coupon-editor"
            onSubmit={saveCoupon}
            className="ops-coupon-editor scroll-mt-28 rounded-2xl border border-primary/30 bg-card p-5 sm:p-6 xl:sticky xl:top-28"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-primary">
                  {editing ? "Edit coupon" : "New coupon"}
                </p>
                <h3 className="mt-2 font-display text-2xl text-foreground">
                  {editing ? editing.displayName : "Configure discount"}
                </h3>
              </div>
              {editorOpen ? (
                <button
                  type="button"
                  onClick={resetForm}
                  aria-label="Close coupon editor"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground"
                >
                  <X size={16} />
                </button>
              ) : null}
            </div>

            <div className="ops-coupon-editor-fields mt-5 space-y-4">
              <CouponField label="Internal name / description" htmlFor="coupon-display-name">
                <input
                  id="coupon-display-name"
                  value={form.displayName}
                  onChange={(event) => updateForm("displayName", event.target.value)}
                  maxLength={80}
                  required
                  placeholder="Example: Early-bird delegate offer"
                  className={inputClass}
                />
              </CouponField>

              <CouponField
                label="Internal notes (optional)"
                htmlFor="coupon-description"
                help="Visible only to authenticated organisers; never shown during checkout."
              >
                <textarea
                  id="coupon-description"
                  value={form.description}
                  onChange={(event) => updateForm("description", event.target.value)}
                  maxLength={240}
                  rows={2}
                  placeholder="Purpose, audience or approval note"
                  className={`${inputClass} resize-y`}
                />
              </CouponField>

              <CouponField
                label={editing ? "Replace coupon code (optional)" : "Coupon code"}
                htmlFor="coupon-code"
                help={
                  editing
                    ? `Current saved code: ${editing.codeHint}. Leave blank to keep it.`
                    : "3–32 letters, numbers, underscores or hyphens. The full code cannot be viewed again."
                }
              >
                <input
                  id="coupon-code"
                  value={form.code}
                  onChange={(event) =>
                    updateForm("code", event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))
                  }
                  minLength={editing ? undefined : 3}
                  maxLength={32}
                  required={!editing}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={editing ? "Leave blank to keep current code" : "FEST2026"}
                  className={`${inputClass} font-mono uppercase`}
                />
              </CouponField>

              <fieldset>
                <legend className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  Discount type
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/45 p-1.5">
                  {(["fixed", "percent"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={form.discountType === type}
                      onClick={() => updateForm("discountType", type)}
                      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg text-[0.58rem] font-semibold uppercase tracking-[0.14em] ${
                        form.discountType === type
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {type === "fixed" ? <BadgeIndianRupee size={15} /> : <Percent size={15} />}
                      {type === "fixed" ? "Fixed ₹" : "Percentage"}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-3 sm:grid-cols-2">
                <CouponField
                  label={
                    form.discountType === "fixed" ? "Discount amount (₹)" : "Discount value (%)"
                  }
                  htmlFor="coupon-discount-value"
                >
                  <input
                    id="coupon-discount-value"
                    type="number"
                    min="1"
                    max={form.discountType === "percent" ? "100" : undefined}
                    step="1"
                    value={form.discountValue}
                    onChange={(event) => updateDiscountValue(event.target.value)}
                    required
                    className={inputClass}
                  />
                </CouponField>
                <CouponField
                  label="Minimum subtotal (₹)"
                  htmlFor="coupon-minimum-subtotal"
                  help="Optional; blank means no minimum."
                >
                  <input
                    id="coupon-minimum-subtotal"
                    type="number"
                    min="0"
                    step="1"
                    value={form.minimumSubtotal}
                    onChange={(event) => updateForm("minimumSubtotal", event.target.value)}
                    placeholder="0"
                    className={inputClass}
                  />
                </CouponField>
              </div>

              {form.discountType === "percent" ? (
                <CouponField
                  label="Maximum discount cap (₹)"
                  htmlFor="coupon-maximum-discount"
                  help={
                    form.discountValue === "100"
                      ? "A 100% complimentary coupon cannot have a cap."
                      : "Optional protection for percentage coupons."
                  }
                >
                  <input
                    id="coupon-maximum-discount"
                    type="number"
                    min="1"
                    step="1"
                    value={form.maximumDiscount}
                    onChange={(event) => updateForm("maximumDiscount", event.target.value)}
                    placeholder="No cap"
                    disabled={isComplimentaryCoupon}
                    className={inputClass}
                  />
                </CouponField>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <CouponField
                  label="Total-use limit"
                  htmlFor="coupon-usage-limit"
                  help="Optional; blank means unlimited."
                >
                  <input
                    id="coupon-usage-limit"
                    type="number"
                    min="1"
                    step="1"
                    value={form.usageLimit}
                    onChange={(event) => updateForm("usageLimit", event.target.value)}
                    placeholder="Unlimited"
                    className={inputClass}
                  />
                </CouponField>
                <CouponField label="Per-account limit" htmlFor="coupon-user-limit">
                  <input
                    id="coupon-user-limit"
                    type="number"
                    min="1"
                    step="1"
                    value={form.perUserLimit}
                    onChange={(event) => updateForm("perUserLimit", event.target.value)}
                    required
                    className={inputClass}
                  />
                </CouponField>
              </div>

              <div className="grid min-w-0 gap-4 rounded-xl border border-border bg-background/30 p-3 sm:p-4">
                <div>
                  <p className="text-xs font-semibold text-foreground">Coupon schedule</p>
                  <p className="mt-1 text-[0.68rem] leading-relaxed text-muted-foreground">
                    Select the date and time separately. This keeps every field readable on phones,
                    tablets and laptops.
                  </p>
                </div>
                <CouponScheduleField
                  id="coupon-starts-at"
                  label="Starts (optional)"
                  value={form.startsAt}
                  onChange={(value) => updateForm("startsAt", value)}
                  defaultTime={{ hour: "09", minute: "00", period: "AM" }}
                />
                <CouponScheduleField
                  id="coupon-ends-at"
                  label={isComplimentaryCoupon ? "Ends (required)" : "Ends (optional)"}
                  value={form.endsAt}
                  onChange={(value) => updateForm("endsAt", value)}
                  defaultTime={{ hour: "11", minute: "59", period: "PM" }}
                  required={isComplimentaryCoupon}
                  help={
                    isComplimentaryCoupon
                      ? "For security, 100% coupons must expire within 31 days. A 30-day expiry is filled automatically."
                      : undefined
                  }
                />
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs leading-relaxed text-red-600 dark:text-red-300"
                >
                  {formError}
                </p>
              ) : null}

              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border bg-background/45 p-4">
                <span>
                  <span className="block text-xs font-semibold text-foreground">
                    Activate after saving
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                    Schedule and limits still determine whether the coupon can be used.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => updateForm("isActive", event.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--primary)]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-[0.6rem] font-semibold uppercase tracking-[0.17em] text-primary-foreground disabled:opacity-60"
            >
              {saving ? <LoadingOrb /> : <TicketCheck size={15} />}
              {saving ? "Saving securely…" : editing ? "Save coupon changes" : "Create coupon"}
            </button>
          </form>
        ) : null}

        <div className="min-w-0">
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <label className="relative block">
              <span className="sr-only">Search coupons</span>
              <Search
                size={15}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or masked code"
                className={`${inputClass} pl-11`}
              />
            </label>
            <FilterSelect label="Coupon status" value={statusFilter} onChange={setStatusFilter}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="scheduled">Scheduled</option>
              <option value="expired">Expired</option>
              <option value="exhausted">Exhausted</option>
              <option value="archived">Archived</option>
            </FilterSelect>
          </div>

          <div className="ops-coupon-card-grid mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            {visibleCoupons.map((coupon) => (
              <CouponCard
                key={coupon.id}
                coupon={coupon}
                previewMode={previewMode}
                busy={actionId === coupon.id}
                onEdit={editCoupon}
                onToggle={(item) => void toggleCoupon(item)}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
          {!visibleCoupons.length ? (
            <div className="mt-4 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <TicketCheck size={24} className="mx-auto text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                {coupons.length
                  ? "No coupons match this search and status."
                  : "No managed coupons yet. Create the first one using the secure editor."}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {deleteTarget ? (
        <ConfirmationDialog
          icon={Trash2}
          eyebrow="Coupon lifecycle"
          title="Delete or archive this coupon?"
          description={`${deleteTarget.displayName} (${deleteTarget.codeHint}) will be permanently deleted if unused. If it has redemption history, the server will archive and deactivate it so financial records remain intact.`}
          confirmLabel={actionId === deleteTarget.id ? "Processing…" : "Delete or archive"}
          busy={actionId === deleteTarget.id}
          onCancel={() => !actionId && setDeleteTarget(null)}
          onConfirm={() => void removeCoupon(deleteTarget)}
        />
      ) : null}
    </section>
  );
}

function CouponHealthMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "success" | "scheduled" | "danger";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-500"
      : tone === "danger"
        ? "border-red-500/30 bg-red-500/5 text-red-500"
        : "border-sky-500/30 bg-sky-500/5 text-sky-500";
  return (
    <article className={`rounded-2xl border p-4 ${toneClass}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[0.56rem] font-semibold uppercase tracking-[0.17em]">{label}</span>
        <span className="h-2.5 w-2.5 rounded-full bg-current shadow-[0_0_16px_currentColor]" />
      </div>
      <p className="mt-3 font-display text-3xl text-foreground">{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
    </article>
  );
}

function CouponField({
  label,
  htmlFor,
  help,
  children,
}: {
  label: string;
  htmlFor: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{label}</span>
      <span className="mt-2 block">{children}</span>
      {help ? (
        <span className="mt-1.5 block text-[0.68rem] leading-relaxed text-muted-foreground">
          {help}
        </span>
      ) : null}
    </label>
  );
}

function CouponScheduleField({
  id,
  label,
  value,
  onChange,
  defaultTime,
  required = false,
  help,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  defaultTime: Pick<CouponDateTimeParts, "hour" | "minute" | "period">;
  required?: boolean;
  help?: string;
}) {
  const parts = couponDateTimeParts(value, defaultTime);
  const updatePart = <Key extends keyof CouponDateTimeParts>(
    key: Key,
    nextValue: CouponDateTimeParts[Key],
  ) => {
    onChange(couponDateTimeLocal({ ...parts, [key]: nextValue }));
  };

  return (
    <fieldset className="min-w-0 rounded-xl border border-border bg-card/70 p-3">
      <legend className="px-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </legend>
      <div className="grid min-w-0 gap-2">
        <label htmlFor={`${id}-date`} className="text-[0.62rem] text-muted-foreground">
          Date
        </label>
        <input
          id={`${id}-date`}
          type="date"
          value={parts.date}
          onChange={(event) => {
            if (!event.target.value) {
              onChange("");
              return;
            }
            updatePart("date", event.target.value);
          }}
          required={required}
          className={inputClass}
        />
        <span className="mt-1 text-[0.62rem] text-muted-foreground">Time</span>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(4rem,0.8fr)] gap-2">
          <select
            aria-label={`${label} hour`}
            value={parts.hour}
            onChange={(event) => updatePart("hour", event.target.value)}
            disabled={!parts.date}
            className={`${inputClass} px-2 text-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map(
              (hour) => (
                <option key={hour} value={hour}>
                  {hour}
                </option>
              ),
            )}
          </select>
          <select
            aria-label={`${label} minute`}
            value={parts.minute}
            onChange={(event) => updatePart("minute", event.target.value)}
            disabled={!parts.date}
            className={`${inputClass} px-2 text-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0")).map(
              (minute) => (
                <option key={minute} value={minute}>
                  {minute}
                </option>
              ),
            )}
          </select>
          <select
            aria-label={`${label} AM or PM`}
            value={parts.period}
            onChange={(event) => updatePart("period", event.target.value as CouponMeridiem)}
            disabled={!parts.date}
            className={`${inputClass} px-2 text-center disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
      <div className="mt-2 flex min-h-5 items-start justify-between gap-3">
        {help ? (
          <span className="text-[0.65rem] leading-relaxed text-muted-foreground">{help}</span>
        ) : (
          <span />
        )}
        {value && !required ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="shrink-0 text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-primary"
          >
            Clear
          </button>
        ) : null}
      </div>
    </fieldset>
  );
}

function CouponCard({
  coupon,
  previewMode,
  busy,
  onEdit,
  onToggle,
  onDelete,
}: {
  coupon: CouponRecord;
  previewMode: boolean;
  busy: boolean;
  onEdit: (coupon: CouponRecord) => void;
  onToggle: (coupon: CouponRecord) => void;
  onDelete: (coupon: CouponRecord) => void;
}) {
  const [dryRunSubtotal, setDryRunSubtotal] = useState(
    String(Math.max(coupon.minimumSubtotal, 1199)),
  );
  const [dryRunResult, setDryRunResult] = useState<{
    eligible: boolean;
    message: string;
    discountAmount: number;
    amountDue: number;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const archived = coupon.status === "archived";
  const valueLabel =
    coupon.discountType === "fixed"
      ? formatMoney(coupon.discountValue)
      : `${coupon.discountValue}%${coupon.maximumDiscount ? ` · cap ${formatMoney(coupon.maximumDiscount)}` : ""}`;

  async function runConfigurationCheck() {
    const subtotal = Number(dryRunSubtotal);
    if (!Number.isInteger(subtotal) || subtotal < 0) {
      setDryRunResult({
        eligible: false,
        message: "Enter a valid whole-rupee subtotal.",
        discountAmount: 0,
        amountDue: 0,
      });
      return;
    }
    setChecking(true);
    if (previewMode) {
      const eligible = coupon.operationalStatus === "working" && subtotal >= coupon.minimumSubtotal;
      const rawDiscount =
        coupon.discountType === "fixed"
          ? coupon.discountValue
          : Math.floor((subtotal * coupon.discountValue) / 100);
      const cappedDiscount = coupon.maximumDiscount
        ? Math.min(rawDiscount, coupon.maximumDiscount)
        : rawDiscount;
      const discountAmount = eligible ? Math.min(subtotal, cappedDiscount) : 0;
      setDryRunResult({
        eligible,
        message: eligible
          ? "Preview check passed. Live checks use the canonical database pricing function."
          : coupon.healthReason,
        discountAmount,
        amountDue: subtotal - discountAmount,
      });
      setChecking(false);
      return;
    }
    try {
      const result = await dryRunAdminCoupon({ data: { id: coupon.id, subtotal } });
      if (!result.ok) {
        setDryRunResult({
          eligible: false,
          message: result.message,
          discountAmount: 0,
          amountDue: subtotal,
        });
        return;
      }
      setDryRunResult(result);
    } catch {
      setDryRunResult({
        eligible: false,
        message: "The safe configuration check could not be completed.",
        discountAmount: 0,
        amountDue: subtotal,
      });
    } finally {
      setChecking(false);
    }
  }

  return (
    <article className="ops-coupon-card rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CouponStatusBadge status={coupon.status} />
          <h3 className="mt-3 break-words text-lg font-semibold text-foreground">
            {coupon.displayName}
          </h3>
          <p className="mt-1 font-mono text-xs text-primary">{coupon.codeHint}</p>
          {coupon.description ? (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {coupon.description}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 font-display text-2xl text-accent">{valueLabel}</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <CouponFact
          label="Minimum"
          value={coupon.minimumSubtotal ? formatMoney(coupon.minimumSubtotal) : "None"}
        />
        <CouponFact label="Per account" value={String(coupon.perUserLimit)} />
        <CouponFact
          label="Total limit"
          value={coupon.usageLimit === null ? "Unlimited" : String(coupon.usageLimit)}
        />
        <CouponFact label="Redeemed" value={String(coupon.redeemedCount)} />
      </dl>

      <div className="mt-3 rounded-xl border border-border bg-background/45 p-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          <Clock3 size={13} className="mr-1.5 inline text-primary" />
          {couponScheduleLabel(coupon)}
        </p>
        <p className="mt-2">
          Reserved {coupon.reservedCount} · Refunded {coupon.refundedCount}
        </p>
      </div>

      <div
        className={`mt-3 rounded-xl border p-3 ${
          coupon.operationalStatus === "working"
            ? "border-emerald-500/30 bg-emerald-500/5"
            : coupon.operationalStatus === "scheduled"
              ? "border-sky-500/30 bg-sky-500/5"
              : "border-red-500/30 bg-red-500/5"
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              coupon.operationalStatus === "working"
                ? "bg-emerald-500 shadow-[0_0_14px_rgb(16_185_129/0.8)]"
                : coupon.operationalStatus === "scheduled"
                  ? "bg-sky-500 shadow-[0_0_14px_rgb(14_165_233/0.8)]"
                  : "bg-red-500 shadow-[0_0_14px_rgb(239_68_68/0.8)]"
            }`}
          />
          <strong className="text-[0.56rem] uppercase tracking-[0.14em] text-foreground">
            {coupon.operationalStatus === "working"
              ? "Working"
              : coupon.operationalStatus === "scheduled"
                ? "Scheduled"
                : "Not working"}
          </strong>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{coupon.healthReason}</p>
        {coupon.usageLimit !== null ? (
          <div className="mt-3">
            <div className="flex justify-between gap-3 text-[0.58rem] text-muted-foreground">
              <span>{coupon.accountedCount} accounted uses</span>
              <span>{coupon.remainingCapacity} remaining</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${coupon.utilisationPercent ?? 0}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      {!archived ? (
        <div className="mt-3 rounded-xl border border-border bg-background/35 p-3">
          <p className="text-[0.54rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Safe configuration check
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Validates pricing only. Does not reserve a use or test a particular customer account.
          </p>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              type="number"
              min="0"
              step="1"
              value={dryRunSubtotal}
              onChange={(event) => {
                setDryRunSubtotal(event.target.value);
                setDryRunResult(null);
              }}
              aria-label={`Test subtotal for ${coupon.displayName}`}
              className="min-h-10 min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
            />
            <button
              type="button"
              disabled={checking}
              onClick={() => void runConfigurationCheck()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/40 px-3 text-[0.54rem] font-semibold uppercase tracking-[0.11em] text-primary disabled:opacity-50"
            >
              {checking ? <LoadingOrb /> : <ShieldCheck size={13} />}
              Check
            </button>
          </div>
          {dryRunResult ? (
            <div
              role="status"
              className={`mt-2 rounded-lg border p-2.5 text-xs leading-relaxed ${
                dryRunResult.eligible
                  ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                  : "border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300"
              }`}
            >
              <p>{dryRunResult.message}</p>
              <p className="mt-1 font-mono">
                Discount {formatMoney(dryRunResult.discountAmount)} · Due{" "}
                {formatMoney(dryRunResult.amountDue)}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {archived ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Archived coupon retained as a read-only financial record.
          </p>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(coupon)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-foreground disabled:opacity-50"
            >
              <Eye size={13} /> Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggle(coupon)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-accent/35 px-3 text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-accent disabled:opacity-50"
            >
              {busy ? <LoadingOrb /> : <Activity size={13} />}
              {coupon.isActive ? "Deactivate" : "Activate"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(coupon)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/35 px-3 text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-primary disabled:opacity-50"
            >
              <Trash2 size={13} /> Delete / archive
            </button>
          </>
        )}
      </div>
    </article>
  );
}

function CouponFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/45 p-2.5">
      <dt className="text-[0.5rem] uppercase tracking-[0.13em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-foreground">{value}</dd>
    </div>
  );
}

function CouponStatusBadge({ status }: { status: CouponRecord["status"] }) {
  const style =
    status === "active"
      ? "border-emerald-500/35 text-emerald-500"
      : status === "scheduled"
        ? "border-sky-500/35 text-sky-500"
        : status === "archived"
          ? "border-border text-muted-foreground"
          : "border-red-500/35 text-red-500";
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[0.52rem] font-semibold uppercase tracking-[0.14em] ${style}`}
    >
      {status}
    </span>
  );
}

function couponScheduleLabel(coupon: CouponRecord) {
  if (coupon.status === "archived")
    return `Archived ${coupon.archivedAt ? formatDate(coupon.archivedAt) : ""}`.trim();
  if (coupon.startsAt && coupon.endsAt) {
    return `${formatDate(coupon.startsAt)} to ${formatDate(coupon.endsAt)}`;
  }
  if (coupon.startsAt) return `Starts ${formatDate(coupon.startsAt)}`;
  if (coupon.endsAt) return `Ends ${formatDate(coupon.endsAt)}`;
  return "No schedule limit";
}

function RegistrationDashboard({ data, onSignOut }: { data: AdminData; onSignOut?: () => void }) {
  const router = useRouter();
  const search = Route.useSearch();
  const previewMode = import.meta.env.DEV && search.preview === "dashboard";
  const [rows, setRows] = useState(data.registrations);
  const [announcements, setAnnouncements] = useState(data.announcements);
  const [auditLog, setAuditLog] = useState(data.auditLog);
  const [notifications, setNotifications] = useState(data.notifications);
  const [coupons, setCoupons] = useState<CouponRecord[]>(data.coupons);
  const [sponsorInquiries, setSponsorInquiries] = useState(data.sponsorInquiries);
  const [systemHealth, setSystemHealth] = useState(data.systemHealth);
  const [dataScope, setDataScope] = useState(data.dataScope);
  const [overview, setOverview] = useState(data.overview);
  const [query, setQuery] = useState(search.registration ?? "");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [activeSection, setActiveSection] = useState<AdminSection>(
    search.registration
      ? "registrations"
      : previewMode && search.section === "team"
        ? "staff"
        : previewMode && (search.section === "audit" || search.section === "system")
          ? search.section
          : "overview",
  );
  const [selectedRegistrationId, setSelectedRegistrationId] = useState<string | null>(() => {
    if (!search.registration) return null;
    return data.registrations.find((row) => row.delegate_id === search.registration)?.id ?? null;
  });
  const [updatingPayment, setUpdatingPayment] = useState<string | null>(null);
  const [cashTarget, setCashTarget] = useState<Registration | null>(null);
  const [onlineApprovalTarget, setOnlineApprovalTarget] = useState<Registration | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Registration | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(() => new Date());

  useEffect(() => setRows(data.registrations), [data.registrations]);
  useEffect(() => setAnnouncements(data.announcements), [data.announcements]);
  useEffect(() => setAuditLog(data.auditLog), [data.auditLog]);
  useEffect(() => setNotifications(data.notifications), [data.notifications]);
  useEffect(() => setCoupons(data.coupons), [data.coupons]);
  useEffect(() => setSponsorInquiries(data.sponsorInquiries), [data.sponsorInquiries]);
  useEffect(() => setSystemHealth(data.systemHealth), [data.systemHealth]);
  useEffect(() => setDataScope(data.dataScope), [data.dataScope]);
  useEffect(() => setOverview(data.overview), [data.overview]);
  useEffect(() => {
    if (!search.registration || previewMode) return;
    let current = true;
    void getAdminRegistrationPage({ data: { query: search.registration, page: 1, pageSize: 25 } })
      .then((result) => {
        const row = result.records.find((item) => item.delegate_id === search.registration);
        if (!current || !row) return;
        setRows((existing) =>
          existing.some((item) => item.id === row.id) ? existing : [...existing, row],
        );
        setSelectedRegistrationId(row.id);
      })
      .catch(() => {
        if (current)
          setNotice("This registration could not be opened. Search for its Delegate ID and retry.");
      });
    return () => {
      current = false;
    };
  }, [search.registration, previewMode]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesPayment = paymentFilter === "all" || row.payment_status === paymentFilter;
      const matchesMethod = methodFilter === "all" || row.payment_method === methodFilter;
      const selectedEventNames = parseRegistrationEventSnapshots(row.selected_events).map(
        (event) => event.name,
      );
      const haystack = [
        row.delegate_id,
        row.full_name,
        row.email,
        row.phone ?? "",
        row.college,
        row.fest_edition,
        row.payment_method,
        ...selectedEventNames,
        row.profiles?.year_of_study ?? "",
        row.profiles?.city ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return matchesPayment && matchesMethod && (!needle || haystack.includes(needle));
    });
  }, [methodFilter, paymentFilter, query, rows]);

  const { paid, pending, failed, demo, cashDue, recordedRevenue } = overview;
  const selectedRegistration = selectedRegistrationId
    ? (rows.find((row) => row.id === selectedRegistrationId) ?? null)
    : null;

  function addAudit(entry: AuditEntry | null) {
    if (entry) setAuditLog((current) => [entry, ...current].slice(0, 75));
    if (!previewMode)
      void getAdminTotals()
        .then(setOverview)
        .catch(() => setNotice("Change saved. Refresh the dashboard to reload current totals."));
  }

  async function refreshDashboard() {
    if (previewMode) {
      setLastRefreshedAt(new Date());
      setNotice("Local preview refreshed. No production data or mutation was used.");
      return;
    }
    setRefreshing(true);
    setNotice("");
    try {
      const result = await getAdminDashboard();
      if (result.state !== "ready") {
        setNotice("The dashboard could not be refreshed. Your session may have expired.");
        return;
      }
      setRows(result.registrations);
      setAnnouncements(result.announcements);
      setAuditLog(result.auditLog);
      setNotifications(result.notifications);
      setCoupons(result.coupons);
      setSponsorInquiries(result.sponsorInquiries);
      setSystemHealth(result.systemHealth);
      setDataScope(result.dataScope);
      setOverview(result.overview);
      setLastRefreshedAt(new Date());
      setNotice("Dashboard refreshed.");
    } catch {
      setNotice("Refresh failed. Check your connection and try again; no records were changed.");
    } finally {
      setRefreshing(false);
    }
  }

  async function signOut() {
    if (previewMode) return;
    try {
      const result = await logoutAdmin();
      if (!result.ok) {
        setNotice("Sign out could not be confirmed. Please try again.");
        return;
      }
      onSignOut?.();
      await router.invalidate();
    } catch {
      setNotice("Sign out could not be confirmed. Check your connection and try again.");
    }
  }

  function markCashPaid(row: Registration) {
    setRows((current) =>
      current.some((item) => item.id === row.id) ? current : [...current, row],
    );
    setCashTarget(row);
  }

  async function confirmSelectedCashPayment() {
    if (!cashTarget || updatingPayment) return;
    if (previewMode) {
      setNotice("Local preview only. Payment changes are disabled.");
      return;
    }
    const row = cashTarget;
    setUpdatingPayment(row.delegate_id);
    setNotice("");
    try {
      const result = await confirmCashPayment({ data: { delegateId: row.delegate_id } });
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      setRows((current) =>
        current.map((item) =>
          item.id === result.registration.id ? { ...item, ...result.registration } : item,
        ),
      );
      addAudit(result.auditEntry);
      setCashTarget(null);
      setNotice(`${row.delegate_id} marked paid. Its QR pass is now active.`);
    } catch {
      setNotice(
        "Payment confirmation could not be verified. Refresh the registration status before trying again.",
      );
    } finally {
      setUpdatingPayment(null);
    }
  }

  async function approveSelectedOnlinePayment(paymentId: string, reason: string) {
    if (!onlineApprovalTarget || updatingPayment) return;
    if (previewMode) {
      setNotice("Local preview only. Payment changes are disabled.");
      return;
    }
    const row = onlineApprovalTarget;
    setUpdatingPayment(row.delegate_id);
    setNotice("");
    try {
      const result = await approveVerifiedRazorpayPayment({
        data: { delegateId: row.delegate_id, paymentId, reason },
      });
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      if (!result.registration) {
        setNotice("The payment was confirmed, but the updated registration could not be loaded.");
        return;
      }
      const registration = result.registration;
      setRows((current) =>
        current.map((item) => (item.id === registration.id ? { ...item, ...registration } : item)),
      );
      if (result.notifications.length) {
        setNotifications((current) => [
          ...result.notifications,
          ...current.filter((notification) => notification.registration_id !== row.id),
        ]);
      }
      addAudit(result.auditEntry);
      setOnlineApprovalTarget(null);
      setNotice(
        result.alreadyConfirmed
          ? `${row.delegate_id} was already confirmed with that payment.`
          : `${row.delegate_id} was verified directly with Razorpay and approved.`,
      );
    } catch {
      setNotice(
        "The payment result could not be verified. Refresh its status before trying again; do not charge the participant again.",
      );
    } finally {
      setUpdatingPayment(null);
    }
  }

  async function permanentlyDeleteRegistration() {
    if (!deleteTarget || deleting) return;
    if (previewMode) {
      setNotice("Local preview only. Registration deletion is disabled.");
      return;
    }
    setDeleting(true);
    setNotice("");
    try {
      const result = await deleteRegistration({
        data: { id: deleteTarget.id, delegateId: deleteTarget.delegate_id },
      });
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      setRows((current) => current.filter((row) => row.id !== result.id));
      setDataScope((current) => ({
        ...current,
        registrations: {
          ...current.registrations,
          loaded: Math.max(0, current.registrations.loaded - 1),
          total: Math.max(0, current.registrations.total - 1),
        },
      }));
      addAudit(result.auditEntry);
      setSelectedRegistrationId((current) => (current === deleteTarget.id ? null : current));
      setDeleteTarget(null);
      setNotice(`${deleteTarget.delegate_id} was permanently deleted.`);
    } catch {
      setNotice("Deletion could not be confirmed. Refresh the records before trying again.");
    } finally {
      setDeleting(false);
    }
  }

  async function retryNotification(item: Notification) {
    if (previewMode) {
      setNotice("Local preview only. Email delivery is disabled.");
      return;
    }
    setNotice("");
    try {
      const result = await retryRegistrationNotification({ data: { id: item.id } });
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      if (result.notification) {
        setNotifications((current) =>
          current.map((notification) =>
            notification.id === result.notification?.id ? result.notification : notification,
          ),
        );
      }
      addAudit(result.auditEntry);
      setNotice(
        result.notification?.status === "sent"
          ? "Email accepted by the provider. Inbox delivery is tracked separately."
          : "Notification queued for another safe delivery attempt.",
      );
    } catch {
      setNotice(
        "The delivery attempt could not be confirmed. Refresh the queue to check its status.",
      );
    }
  }

  return (
    <PageShell
      className="ops-workspace-page"
      eyebrow="CEREBREXIA 2026 · Private administration"
      title="Organiser workspace"
      description="A protected operations workspace for delegate registrations, payment status, communications and delivery health."
    >
      <AdminWorkspaceHeader
        previewMode={previewMode}
        refreshing={refreshing}
        lastRefreshedAt={lastRefreshedAt}
        onRefresh={() => void refreshDashboard()}
        onSignOut={() => void signOut()}
      />

      {previewMode ? (
        <p className="ops-preview-notice mt-5 rounded-xl border border-sky-500/30 bg-sky-500/5 px-4 py-3 text-sm leading-relaxed text-foreground">
          <strong>Local design preview.</strong> All records shown here are synthetic. Mutations and
          production data access remain disabled in this preview.
        </p>
      ) : null}

      <div className="ops-workspace-grid">
        <AdminSectionNavigation
          active={activeSection}
          registrations={overview.registrations}
          sponsors={overview.newSponsors}
          coupons={coupons.length}
          messages={announcements.filter((item) => item.is_active).length}
          deliveryIssues={overview.deliveryFailed}
          onChange={setActiveSection}
        />
        <div className="ops-workspace-content" aria-label="Current workspace section">
          {notice && (
            <p
              role="status"
              className="mt-5 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-foreground"
            >
              <BellRing size={16} className="mt-0.5 shrink-0 text-primary" /> {notice}
            </p>
          )}

          {activeSection === "overview" ? (
            <OverviewDashboard
              overview={overview}
              registrations={rows}
              announcements={announcements}
              failed={failed}
              cashDue={cashDue}
              deliveryFailed={overview.deliveryFailed}
              deliveryWaiting={overview.deliveryPending}
              onNavigate={setActiveSection}
              onViewRegistration={(row) => {
                setSelectedRegistrationId(row.id);
                setActiveSection("registrations");
              }}
            />
          ) : null}

          {activeSection === "registrations" ? (
            <RegistrationManager
              filtered={filtered}
              totalRecords={overview.registrations}
              previewMode={previewMode}
              revision={`${lastRefreshedAt.toISOString()}-${auditLog[0]?.id ?? ""}`}
              query={query}
              paymentFilter={paymentFilter}
              methodFilter={methodFilter}
              updatingPayment={updatingPayment}
              onQueryChange={setQuery}
              onPaymentFilterChange={setPaymentFilter}
              onMethodFilterChange={setMethodFilter}
              onMarkPaid={markCashPaid}
              onDelete={setDeleteTarget}
              onView={(row) => {
                setRows((current) =>
                  current.some((item) => item.id === row.id)
                    ? current.map((item) => (item.id === row.id ? row : item))
                    : [...current, row],
                );
                setSelectedRegistrationId(row.id);
              }}
            />
          ) : null}

          {activeSection === "accounts" ? (
            <AccountManager previewMode={previewMode} revision={lastRefreshedAt.toISOString()} />
          ) : null}

          {activeSection === "staff" ? <StaffManager previewMode={previewMode} /> : null}

          {activeSection === "sponsors" ? (
            <SponsorManager
              previewMode={previewMode}
              revision={lastRefreshedAt.toISOString()}
              inquiries={sponsorInquiries}
              onChange={setSponsorInquiries}
              onAudit={addAudit}
              onNotice={setNotice}
            />
          ) : null}

          {activeSection === "coupons" ? (
            <CouponManager
              coupons={coupons}
              previewMode={previewMode}
              onCouponsChange={setCoupons}
              onAudit={addAudit}
              onNotice={setNotice}
            />
          ) : null}

          {activeSection === "messages" ? (
            <AnnouncementManager
              previewMode={previewMode}
              announcements={announcements}
              onAnnouncementsChange={setAnnouncements}
              onAudit={addAudit}
              onNotice={setNotice}
            />
          ) : null}

          {activeSection === "delivery" ? (
            <NotificationQueue
              notifications={notifications}
              onRetry={retryNotification}
              previewMode={previewMode}
              revision={`${lastRefreshedAt.toISOString()}-${auditLog[0]?.id ?? ""}`}
            />
          ) : null}

          {activeSection === "audit" ? (
            <AuditLog
              entries={auditLog}
              previewMode={previewMode}
              revision={`${lastRefreshedAt.toISOString()}-${auditLog[0]?.id ?? ""}`}
            />
          ) : null}

          {activeSection === "system" ? (
            <SystemHealthDashboard health={systemHealth} dataScope={dataScope} />
          ) : null}

          {selectedRegistration ? (
            <RegistrationDetailDialog
              registration={selectedRegistration}
              notifications={notifications.filter(
                (notification) => notification.registration_id === selectedRegistration.id,
              )}
              updating={updatingPayment === selectedRegistration.delegate_id}
              onClose={() => setSelectedRegistrationId(null)}
              onMarkPaid={markCashPaid}
              onApproveOnline={setOnlineApprovalTarget}
              onDelete={setDeleteTarget}
              onRetryNotification={retryNotification}
            />
          ) : null}

          {cashTarget ? (
            <ConfirmCashDialog
              registration={cashTarget}
              saving={updatingPayment === cashTarget.delegate_id}
              onCancel={() => !updatingPayment && setCashTarget(null)}
              onConfirm={() => void confirmSelectedCashPayment()}
            />
          ) : null}

          {onlineApprovalTarget ? (
            <OnlinePaymentApprovalDialog
              registration={onlineApprovalTarget}
              saving={updatingPayment === onlineApprovalTarget.delegate_id}
              onCancel={() => !updatingPayment && setOnlineApprovalTarget(null)}
              onConfirm={(paymentId, reason) =>
                void approveSelectedOnlinePayment(paymentId, reason)
              }
            />
          ) : null}

          {deleteTarget ? (
            <DeleteRegistrationDialog
              registration={deleteTarget}
              deleting={deleting}
              onCancel={() => !deleting && setDeleteTarget(null)}
              onConfirm={() => void permanentlyDeleteRegistration()}
            />
          ) : null}
        </div>
      </div>
    </PageShell>
  );
}

function SystemHealthDashboard({
  health,
  dataScope,
}: {
  health: AdminData["systemHealth"];
  dataScope: AdminData["dataScope"];
}) {
  const attentionCount = health.checks.filter((check) => check.status !== "operational").length;
  return (
    <section className="mt-6" aria-labelledby="system-health-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-primary">
            Safe diagnostics
          </p>
          <h2 id="system-health-heading" className="mt-2 font-display text-3xl text-foreground">
            System health
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Configuration presence, queue health and bounded data coverage. Secret values, payment
            credentials and authentication tokens are never shown or tested from this screen.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.15em] ${
            attentionCount
              ? "border-amber-500/35 text-amber-500"
              : "border-emerald-500/35 text-emerald-500"
          }`}
        >
          {attentionCount ? `${attentionCount} need attention` : "All checks operational"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {health.checks.map((check) => (
          <article
            key={check.id}
            className={`rounded-2xl border bg-card p-5 ${
              check.status === "operational"
                ? "border-emerald-500/25"
                : check.status === "attention"
                  ? "border-amber-500/30"
                  : "border-red-500/30"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  check.status === "operational"
                    ? "bg-emerald-500/10 text-emerald-500"
                    : check.status === "attention"
                      ? "bg-amber-500/10 text-amber-500"
                      : "bg-red-500/10 text-red-500"
                }`}
              >
                {check.status === "operational" ? <Check size={18} /> : <AlertTriangle size={18} />}
              </span>
              <span
                className={`rounded-full border px-2.5 py-1 text-[0.52rem] font-semibold uppercase tracking-[0.13em] ${
                  check.status === "operational"
                    ? "border-emerald-500/30 text-emerald-500"
                    : "border-amber-500/30 text-amber-500"
                }`}
              >
                {check.status}
              </span>
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">{check.label}</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{check.detail}</p>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <p className="text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-primary">
            Notification queue
          </p>
          <h3 className="mt-2 font-display text-2xl text-foreground">Delivery snapshot</h3>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
            <OverviewFact
              label={health.delivery.pendingIncludesProcessing ? "Pending + processing" : "Pending"}
              value={String(health.delivery.pending)}
            />
            <OverviewFact
              label="Processing"
              value={
                health.delivery.processing === null
                  ? "Included above"
                  : String(health.delivery.processing)
              }
            />
            <OverviewFact
              label="Failed"
              value={String(health.delivery.failed)}
              danger={health.delivery.failed > 0}
            />
            <OverviewFact label="Sent" value={String(health.delivery.sent)} />
          </dl>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <p className="text-[0.56rem] font-semibold uppercase tracking-[0.18em] text-primary">
            Data coverage
          </p>
          <h3 className="mt-2 font-display text-2xl text-foreground">Bounded admin queries</h3>
          <div className="mt-4 space-y-3 text-xs">
            <DataScopeRow label="Registrations" scope={dataScope.registrations} />
            <DataScopeRow label="Sponsor enquiries" scope={dataScope.sponsors} />
            <DataScopeRow
              label="Latest delivery jobs"
              scope={{
                loaded: dataScope.notifications.loaded,
                total: dataScope.notifications.truncated
                  ? dataScope.notifications.limit
                  : dataScope.notifications.loaded,
                truncated: dataScope.notifications.truncated,
              }}
            />
          </div>
          <p className="mt-4 text-[0.68rem] leading-relaxed text-muted-foreground">
            Bounded reads protect dashboard speed. A warning appears whenever the current view does
            not contain the full history.
          </p>
        </section>
      </div>

      <p className="mt-4 text-right text-[0.6rem] text-muted-foreground">
        Generated {formatDate(health.generatedAt)}
      </p>
    </section>
  );
}

function DataScopeRow({
  label,
  scope,
}: {
  label: string;
  scope: { loaded: number; total: number; truncated: boolean };
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/45 p-3">
      <span className="text-foreground">{label}</span>
      <span className={scope.truncated ? "text-amber-500" : "text-emerald-500"}>
        {scope.truncated
          ? `${scope.loaded} loaded · more available`
          : `${scope.loaded} of ${scope.total}`}
      </span>
    </div>
  );
}

function NotificationQueue({
  notifications,
  onRetry,
  previewMode,
  revision,
}: {
  notifications: Notification[];
  onRetry: (notification: Notification) => Promise<void>;
  previewMode: boolean;
  revision: string;
}) {
  const [retrying, setRetrying] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const filteredNotifications = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notifications.filter((notification) => {
      const matchesStatus =
        statusFilter === "all" ||
        notification.status === statusFilter ||
        statusFilter === `delivery:${notification.delivery_state}`;
      const matchesKind = kindFilter === "all" || notification.kind === kindFilter;
      const haystack = [
        notification.registrations?.delegate_id ?? "",
        notification.registrations?.full_name ?? "",
        notification.registrations?.email ?? "",
        notification.source,
        notification.last_error ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return matchesStatus && matchesKind && (!needle || haystack.includes(needle));
    });
  }, [kindFilter, notifications, query, statusFilter]);
  const result = useAdminPage({
    fetchPage: getAdminNotificationPage,
    initialRecords: filteredNotifications,
    query,
    status: statusFilter,
    method: kindFilter,
    previewMode,
    revision,
  });
  const failed = result.records.filter((item) => item.status === "failed").length;
  const pending = result.records.filter((item) =>
    ["pending", "processing"].includes(item.status),
  ).length;
  const sent = result.records.filter((item) => item.status === "sent").length;

  async function retry(notification: Notification) {
    if (previewMode) return;
    setRetrying(notification.id);
    try {
      await onRetry(notification);
    } finally {
      setRetrying(null);
    }
  }

  return (
    <section
      className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6"
      aria-labelledby="notification-queue-heading"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.62rem] uppercase tracking-[0.24em] text-primary">
            Transactional delivery
          </p>
          <h2
            id="notification-queue-heading"
            className="mt-1 font-display text-3xl text-foreground"
          >
            Registration notification queue
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            User confirmations and organiser alerts are idempotent, audited and retried without
            charging delegates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-emerald-500/30 px-3 py-1.5 text-emerald-500">
            This page: {sent} accepted by email provider
          </span>
          <span className="rounded-full border border-border px-3 py-1.5 text-muted-foreground">
            {pending} pending
          </span>
          <span className="rounded-full border border-primary/40 px-3 py-1.5 text-primary">
            {failed} failed
          </span>
        </div>
      </div>

      <div className="mt-5 grid gap-3 rounded-xl border border-border bg-background/35 p-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <label className="relative block md:col-span-2 xl:col-span-1">
          <span className="sr-only">Search notification delivery</span>
          <Search
            size={15}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search delegate, email, source or error"
            className={`${inputClass} pl-11`}
          />
        </label>
        <FilterSelect label="Delivery status" value={statusFilter} onChange={setStatusFilter}>
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="sent">Accepted by email provider</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
          <option value="delivery:delivered">Delivered to mail server</option>
          <option value="delivery:delivery_delayed">Provider delayed</option>
          <option value="delivery:bounced">Bounced</option>
          <option value="delivery:complained">Spam complaint</option>
          <option value="delivery:failed">Provider failed</option>
          <option value="delivery:suppressed">Provider suppressed</option>
          <option value="delivery:untracked">Receipt not yet tracked</option>
        </FilterSelect>
        <FilterSelect label="Notification type" value={kindFilter} onChange={setKindFilter}>
          <option value="all">All recipients</option>
          <option value="delegate_confirmation">Delegate email</option>
          <option value="admin_registration">Admin email</option>
        </FilterSelect>
      </div>

      <AdminPagination {...result} onPage={result.setPage} onRetry={result.reload} />
      <p className="mt-3 text-xs text-muted-foreground">
        Acceptance means Resend accepted the message. Delivery receipts below come from verified
        provider webhooks; “delivered” means the recipient mail server accepted it, not that it was
        read or placed in the inbox. Old messages may have no tracked receipt.
      </p>

      <div className="mt-5 space-y-3">
        {result.records.map((notification) => (
          <article
            key={notification.id}
            className="grid gap-3 rounded-xl border border-border bg-background/55 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-primary">
                  {notification.registrations?.delegate_id ?? "Deleted registration"}
                </span>
                <span className="rounded-full border border-border px-2 py-0.5 text-[0.54rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {notification.kind === "delegate_confirmation" ? "Delegate email" : "Admin email"}
                </span>
                {notification.source === "demo_coupon" ? (
                  <span className="rounded-full border border-amber-500/40 px-2 py-0.5 text-[0.54rem] font-bold uppercase tracking-[0.14em] text-amber-400">
                    Demo
                  </span>
                ) : null}
                <DeliveryBadge status={notification.status} />
                <EmailReceiptBadge state={notification.delivery_state} />
              </div>
              <p className="mt-2 truncate text-sm text-foreground">
                {notification.registrations?.full_name ?? "Registration removed"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Attempts {notification.attempt_count}/{notification.max_attempts}
                {notification.sent_at
                  ? ` · Accepted ${formatDate(notification.sent_at)}`
                  : notification.next_attempt_at
                    ? ` · Next attempt ${formatDate(notification.next_attempt_at)}`
                    : " · No next attempt scheduled"}
              </p>
              {notification.delivery_event_at ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Provider receipt: {formatDate(notification.delivery_event_at)}
                </p>
              ) : null}
              {notification.last_error ? (
                <p className="mt-2 text-xs text-primary">{notification.last_error}</p>
              ) : null}
            </div>
            {notification.status === "failed" ? (
              <button
                type="button"
                disabled={previewMode || retrying === notification.id}
                onClick={() => void retry(notification)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/40 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-primary disabled:opacity-60"
              >
                <Send size={14} /> {retrying === notification.id ? "Retrying…" : "Retry safely"}
              </button>
            ) : null}
          </article>
        ))}
        {!result.loading && !result.error && !result.total ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            {notifications.length
              ? "No delivery jobs match the current search and filters."
              : "No notification jobs yet. They will appear after a verified payment or authorised demo confirmation."}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function AnnouncementManager({
  previewMode,
  announcements,
  onAnnouncementsChange,
  onAudit,
  onNotice,
}: {
  previewMode: boolean;
  announcements: Announcement[];
  onAnnouncementsChange: React.Dispatch<React.SetStateAction<Announcement[]>>;
  onAudit: (entry: AuditEntry | null) => void;
  onNotice: (message: string) => void;
}) {
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "important" | "urgent" | "success">("important");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [visibleMessages, setVisibleMessages] = useState(6);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (previewMode) {
      onNotice("Local preview only. Website message changes are disabled.");
      return;
    }
    setSaving(true);
    onNotice("");
    try {
      const result = await publishAnnouncement({
        data: {
          message,
          tone,
          linkLabel: linkLabel || undefined,
          linkUrl: linkUrl || undefined,
          endsAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        },
      });
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onAnnouncementsChange((current) => [
        result.announcement,
        ...current.map((item) => ({ ...item, is_active: false })),
      ]);
      onAudit(result.auditEntry);
      setMessage("");
      setLinkLabel("");
      setLinkUrl("");
      setExpiresAt("");
      onNotice(`Website message saved. Status: ${messageDisplayStatus(result.announcement)}.`);
    } catch {
      onNotice("The website announcement could not be published.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item: Announcement) {
    if (previewMode) {
      onNotice("Local preview only. Website message changes are disabled.");
      return;
    }
    if (!item.is_active && !canEnableMessage(item)) {
      onNotice(
        "This message is outside its publication window. Publish a new message with a current schedule.",
      );
      return;
    }
    onNotice("");
    try {
      const result = await setAnnouncementActive({
        data: { id: item.id, active: !item.is_active },
      });
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onAnnouncementsChange((current) =>
        current.map((entry) =>
          entry.id === result.announcement.id
            ? result.announcement
            : result.announcement.is_active
              ? { ...entry, is_active: false }
              : entry,
        ),
      );
      onAudit(result.auditEntry);
      onNotice(`Website message saved. Status: ${messageDisplayStatus(result.announcement)}.`);
    } catch {
      onNotice("The message status could not be confirmed. Refresh before trying again.");
    }
  }

  async function remove(item: Announcement) {
    if (deleting) return;
    if (previewMode) {
      onNotice("Local preview only. Website message changes are disabled.");
      return;
    }
    setDeleting(true);
    try {
      const result = await deleteAnnouncement({ data: { id: item.id } });
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onAnnouncementsChange((current) => current.filter((entry) => entry.id !== result.id));
      onAudit(result.auditEntry);
      setDeleteTarget(null);
      onNotice("The announcement was deleted.");
    } catch {
      onNotice("Message deletion could not be confirmed. Refresh before trying again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <section
        className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6"
        aria-labelledby="announcements-heading"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/35 bg-primary/10 text-primary">
            <BellRing size={19} />
          </span>
          <div>
            <p className="text-[0.62rem] uppercase tracking-[0.24em] text-primary">
              Website messaging
            </p>
            <h2 id="announcements-heading" className="mt-1 font-display text-3xl text-foreground">
              Publish an announcement
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              A message appears publicly only when enabled and within its publication window.
            </p>
          </div>
        </div>

        <form
          onSubmit={publish}
          className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_12rem_14rem]"
        >
          <label className="lg:col-span-3">
            <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Message · {message.length}/280
            </span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={280}
              required
              rows={3}
              placeholder="Example: Registrations close tonight at 10 PM."
              className={`mt-2 resize-y ${inputClass}`}
            />
          </label>
          <FilterSelect
            label="Tone"
            value={tone}
            onChange={(value) => setTone(value as typeof tone)}
          >
            <option value="info">Information</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
            <option value="success">Success</option>
          </FilterSelect>
          <label>
            <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Link label (optional)
            </span>
            <input
              value={linkLabel}
              onChange={(event) => setLinkLabel(event.target.value)}
              maxLength={40}
              placeholder="Register now"
              className={`mt-2 ${inputClass}`}
            />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Website path
            </span>
            <input
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              maxLength={240}
              placeholder="/register"
              className={`mt-2 ${inputClass}`}
            />
          </label>
          <label>
            <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              Expiry (optional)
            </span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
              className={`mt-2 ${inputClass}`}
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 self-end rounded-lg bg-primary px-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground disabled:opacity-60"
          >
            {saving ? <LoadingOrb /> : null}
            {saving ? "Publishing…" : "Publish to website"}
          </button>
        </form>

        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {announcements.slice(0, visibleMessages).map((item) => (
            <article key={item.id} className="rounded-xl border border-border bg-background/55 p-4">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`rounded-full border px-2.5 py-1 text-[0.55rem] font-semibold uppercase tracking-[0.16em] ${messageDisplayStatus(item) === "Live" ? "border-emerald-500/35 text-emerald-500" : "border-border text-muted-foreground"}`}
                >
                  {messageDisplayStatus(item)}
                </span>
                <span className="text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {item.tone}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground">{item.message}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Created {formatDate(item.created_at)}
                {item.ends_at ? ` · Expires ${formatDate(item.ends_at)}` : ""}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void toggle(item)}
                  className="min-h-10 rounded-lg border border-border px-3 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-foreground"
                >
                  {item.is_active ? "Pause" : "Enable message"}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/35 px-3 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-primary"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </article>
          ))}
          {!announcements.length ? (
            <p className="text-sm text-muted-foreground">
              No announcements have been published yet.
            </p>
          ) : null}
        </div>
        {announcements.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>
              Showing {Math.min(visibleMessages, announcements.length)} of {announcements.length}{" "}
              recently loaded messages.
            </p>
            {visibleMessages < announcements.length && (
              <button
                type="button"
                className="rounded-lg border border-border px-4 py-2 text-foreground"
                onClick={() => setVisibleMessages((count) => count + 6)}
              >
                Show more messages
              </button>
            )}
          </div>
        )}
      </section>
      {deleteTarget ? (
        <ConfirmationDialog
          icon={Trash2}
          eyebrow="Website message"
          title="Delete this announcement?"
          description="The message will be permanently removed from the admin history and can no longer be activated on the public website."
          confirmLabel={deleting ? "Deleting…" : "Delete announcement"}
          busy={deleting}
          onCancel={() => !deleting && setDeleteTarget(null)}
          onConfirm={() => void remove(deleteTarget)}
        />
      ) : null}
    </>
  );
}

function RegistrationTableRow({
  row,
  updating,
  onMarkPaid,
  onDelete,
  onView,
}: RegistrationViewProps) {
  return (
    <tr className="align-top">
      <td className="px-4 py-4">
        <button
          type="button"
          onClick={() => onView(row)}
          className="w-full text-left text-xs underline-offset-4 hover:underline"
        >
          <span className="block font-mono text-primary">{row.delegate_id}</span>
          <strong className="mt-2 block text-foreground">{row.full_name}</strong>
          <span className="mt-1 block text-xs text-muted-foreground">{row.college}</span>
        </button>
      </td>
      <td className="px-4 py-4 text-xs">
        <a className="block text-accent hover:underline" href={`mailto:${row.email}`}>
          {row.email}
        </a>
        {row.phone ? (
          <a className="mt-1 block text-muted-foreground hover:underline" href={`tel:${row.phone}`}>
            {row.phone}
          </a>
        ) : (
          <span className="mt-1 block text-muted-foreground">No phone provided</span>
        )}
      </td>
      <td className="px-4 py-4 text-xs leading-relaxed text-muted-foreground">
        {row.registration_type}
        <br />
        Edition {row.fest_edition}
        {row.promo_code ? (
          <>
            <br />
            Promo: {row.promo_code}
          </>
        ) : null}
        <details className="ops-row-details">
          <summary>View profile</summary>
          <div>
            <ProfileSummary row={row} />
          </div>
        </details>
      </td>
      <td className="px-4 py-4">
        <PaymentSummary row={row} updating={updating} onMarkPaid={onMarkPaid} compact />
      </td>
      <td className="px-4 py-4 text-xs text-muted-foreground">{formatDate(row.created_at)}</td>
      <td className="px-4 py-4">
        <RecordActions row={row} onDelete={onDelete} onView={onView} compact />
      </td>
    </tr>
  );
}

function RegistrationCard({ row, updating, onMarkPaid, onDelete, onView }: RegistrationViewProps) {
  return (
    <article className="ops-registration-card rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-primary">{row.delegate_id}</p>
          <h3 className="mt-2 text-lg font-semibold text-foreground">{row.full_name}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{row.college}</p>
        </div>
        <PaymentBadge
          status={row.payment_status}
          demo={row.payment_status === "test_paid" && row.payment_method === "not_required"}
        />
      </div>
      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Registration</dt>
          <dd className="mt-1 text-foreground">
            {row.registration_type} · {row.fest_edition}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Submitted</dt>
          <dd className="mt-1 text-foreground">{formatDate(row.created_at)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">Verified email</dt>
          <dd className="mt-1 break-all text-foreground">{row.email}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Mobile number</dt>
          <dd className="mt-1 text-foreground">{row.phone || "Not provided"}</dd>
        </div>
      </dl>
      <div className="mt-4 rounded-lg border border-border bg-background/55 p-3 text-xs text-muted-foreground">
        <ProfileSummary row={row} />
      </div>
      <div className="mt-4">
        <PaymentSummary row={row} updating={updating} onMarkPaid={onMarkPaid} />
      </div>
      <div className="mt-4">
        <RecordActions row={row} onDelete={onDelete} onView={onView} />
      </div>
    </article>
  );
}

type RegistrationViewProps = {
  row: Registration;
  updating: boolean;
  onMarkPaid: (row: Registration) => void;
  onDelete: (row: Registration) => void;
  onView: (row: Registration) => void;
};

function ProfileSummary({ row }: { row: Registration }) {
  const selectedEvents = parseRegistrationEventSnapshots(row.selected_events);
  return (
    <>
      <p>
        <strong className="text-foreground">Year:</strong>{" "}
        {row.profiles?.year_of_study || "Not provided"}
      </p>
      <p className="mt-1">
        <strong className="text-foreground">City:</strong> {row.profiles?.city || "Not provided"}
      </p>
      <p className="mt-2">
        <strong className="text-foreground">Notes:</strong> {row.notes || "—"}
      </p>
      <div className="mt-3 border-t border-border/70 pt-3">
        <p>
          <strong className="text-foreground">Events:</strong> {selectedEvents.length} selected
        </p>
        {selectedEvents.length ? (
          <ul className="mt-2 space-y-1">
            {selectedEvents.map((event) => (
              <li key={event.id}>
                {event.name} · {formatMoney(event.fee)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1">No event add-ons.</p>
        )}
      </div>
    </>
  );
}

function PaymentSummary({
  row,
  updating,
  onMarkPaid,
  compact = false,
}: {
  row: Registration;
  updating: boolean;
  onMarkPaid: (row: Registration) => void;
  compact?: boolean;
}) {
  const subtotal = registrationSubtotal(row.amount_due, row.discount_amount);
  const demo = row.payment_status === "test_paid" && row.payment_method === "not_required";
  const details = (
    <>
      <dl className="mt-2 space-y-1 text-xs">
        <div className="ops-price-line text-muted-foreground">
          <dt>Original subtotal</dt>
          <dd>{formatMoney(subtotal)}</dd>
        </div>
        <div className="ops-price-line text-muted-foreground">
          <dt>Discount</dt>
          <dd>−{formatMoney(row.discount_amount)}</dd>
        </div>
        <div className="ops-price-line font-semibold text-accent">
          <dt>Final amount</dt>
          <dd>{formatMoney(row.amount_due)}</dd>
        </div>
      </dl>
      <div className="mt-3 max-w-52 break-all rounded-lg border border-border/70 bg-background/55 p-2 text-[0.62rem] text-muted-foreground">
        <span className="block uppercase tracking-[0.13em]">Payment reference</span>
        <span className="mt-1 block font-mono text-foreground">
          {demo
            ? "DEMO — NOT CHARGED"
            : (row.razorpay_payment_id ?? row.razorpay_order_id ?? "Not available")}
        </span>
      </div>
    </>
  );
  return (
    <>
      <span className="block text-[0.58rem] uppercase tracking-[0.15em] text-muted-foreground">
        {paymentMethodLabel(row.payment_method, row.payment_status, row.amount_due)}
      </span>
      <PaymentBadge status={row.payment_status} demo={demo} />
      {demo ? (
        <span className="mt-2 block text-[0.58rem] font-bold uppercase tracking-[0.13em] text-amber-400">
          Demo pass · do not admit
        </span>
      ) : null}
      {compact ? (
        <>
          <p className="mt-3 font-semibold text-accent">{formatMoney(row.amount_due)}</p>
          <details className="ops-row-details">
            <summary>Payment details</summary>
            <div>{details}</div>
          </details>
        </>
      ) : (
        details
      )}
      {row.payment_method === "cash" && row.payment_status === "pending" ? (
        <button
          type="button"
          onClick={() => void onMarkPaid(row)}
          disabled={updating}
          className="mt-3 rounded-lg bg-primary px-3 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-primary-foreground disabled:opacity-60"
        >
          {updating ? "Saving…" : "Confirm legacy cash received"}
        </button>
      ) : null}
    </>
  );
}

function PaymentBadge({ status, demo = false }: { status: string; demo?: boolean }) {
  const colour =
    status === "paid"
      ? "border-emerald-500/35 text-emerald-500"
      : status === "failed" || status === "refunded"
        ? "border-primary/35 text-primary"
        : "border-amber-500/35 text-amber-500";
  return (
    <span
      className={`mt-2 inline-block rounded-md border bg-background px-3 py-1.5 text-[0.58rem] font-semibold uppercase tracking-[0.14em] ${colour}`}
    >
      {demo ? "Demo confirmed" : status.replace("_", " ")}
    </span>
  );
}

function RecordActions({
  row,
  onDelete,
  onView,
  compact = false,
}: {
  row: Registration;
  onDelete: (row: Registration) => void;
  onView: (row: Registration) => void;
  compact?: boolean;
}) {
  const needsVerifiedApproval =
    row.payment_method === "razorpay" && ["pending", "failed"].includes(row.payment_status);
  const canDeleteDraft = ["pending", "failed"].includes(row.payment_status);
  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "max-w-40" : ""}`}>
      <button
        type="button"
        onClick={() => onView(row)}
        className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-[0.58rem] font-semibold uppercase tracking-[0.12em] ${
          needsVerifiedApproval
            ? "border-emerald-500/45 bg-emerald-500/5 text-emerald-500"
            : "border-accent/35 text-accent"
        }`}
      >
        {needsVerifiedApproval ? <ShieldCheck size={13} /> : <Eye size={13} />}
        {needsVerifiedApproval ? "Review / approve" : "Details"}
      </button>
      {row.phone ? (
        <a
          href={whatsappHref(row)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-500/35 px-3 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-emerald-500"
        >
          <MessageCircle size={13} /> Message
        </a>
      ) : null}
      <a
        href={`mailto:${row.email}`}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-foreground"
      >
        <Mail size={13} /> Email
      </a>
      {canDeleteDraft ? (
        <button
          type="button"
          onClick={() => onDelete(row)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/35 px-3 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-primary"
        >
          <Trash2 size={13} /> Delete draft
        </button>
      ) : null}
    </div>
  );
}

// Keep keyboard navigation inside the topmost operational dialog.
function handleDialogKey(event: KeyboardEvent, anchor: HTMLElement | null, onEscape: () => void) {
  const dialog = anchor?.closest<HTMLElement>(".ops-dialog");
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>(".ops-dialog"));
  const top = dialogs
    .sort(
      (a, b) =>
        Number(getComputedStyle(a.parentElement!).zIndex) -
        Number(getComputedStyle(b.parentElement!).zIndex),
    )
    .at(-1);
  if (!dialog || dialog !== top) return;
  if (event.key === "Escape") {
    event.preventDefault();
    onEscape();
  }
  if (event.key !== "Tab") return;
  const controls = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => node.getClientRects().length > 0);
  const first = controls[0];
  const last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}

function RegistrationDetailDialog({
  registration,
  notifications,
  updating,
  onClose,
  onMarkPaid,
  onApproveOnline,
  onDelete,
  onRetryNotification,
}: {
  registration: Registration;
  notifications: Notification[];
  updating: boolean;
  onClose: () => void;
  onMarkPaid: (row: Registration) => void;
  onApproveOnline: (row: Registration) => void;
  onDelete: (row: Registration) => void;
  onRetryNotification: (notification: Notification) => Promise<void>;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const selectedEvents = parseRegistrationEventSnapshots(registration.selected_events);
  const subtotal = registrationSubtotal(registration.amount_due, registration.discount_amount);
  const demo =
    registration.payment_status === "test_paid" && registration.payment_method === "not_required";

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      handleDialogKey(event, closeButtonRef.current, onClose);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  async function retry(notification: Notification) {
    setRetrying(notification.id);
    try {
      await onRetryNotification(notification);
    } finally {
      setRetrying(null);
    }
  }

  return (
    <div className="ops-dialog-overlay fixed inset-0 z-[90] flex items-center justify-center bg-background/85 px-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-detail-title"
        className="ops-dialog ops-dialog--wide w-full rounded-2xl border border-border bg-card shadow-2xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-card/95 p-5 backdrop-blur sm:p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-primary">{registration.delegate_id}</span>
              <PaymentBadge status={registration.payment_status} demo={demo} />
            </div>
            <h2
              id="registration-detail-title"
              className="mt-3 break-words font-display text-3xl text-foreground sm:text-4xl"
            >
              {registration.full_name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{registration.college}</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close registration details"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          >
            <X size={18} />
          </button>
        </header>

        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
          <div className="space-y-5">
            {demo ? (
              <p className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                Demo pass — not valid for entry
              </p>
            ) : null}

            <DetailSection title="Participant and contact">
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailFact label="Verified email" value={registration.email} breakAll />
                <DetailFact label="Confirmed mobile" value={registration.phone || "Not provided"} />
                <DetailFact
                  label="Year of study"
                  value={registration.profiles?.year_of_study || "Not provided"}
                />
                <DetailFact label="City" value={registration.profiles?.city || "Not provided"} />
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`mailto:${registration.email}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-[0.58rem] font-semibold uppercase tracking-[0.13em] text-foreground"
                >
                  <Mail size={14} /> Email delegate
                </a>
                {registration.phone ? (
                  <a
                    href={whatsappHref(registration)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-500/35 px-3 text-[0.58rem] font-semibold uppercase tracking-[0.13em] text-emerald-500"
                  >
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                ) : null}
              </div>
            </DetailSection>

            <DetailSection title={`Event participation · ${selectedEvents.length}`}>
              {selectedEvents.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {selectedEvents.map((event) => (
                    <li
                      key={event.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/45 p-3 text-xs"
                    >
                      <span className="leading-relaxed text-foreground">{event.name}</span>
                      <strong className="shrink-0 text-accent">{formatMoney(event.fee)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No optional event add-ons selected.</p>
              )}
            </DetailSection>

            <DetailSection title="Recorded consent">
              <dl className="space-y-2 text-xs">
                <ConsentFact label="Terms" value={registration.terms_accepted_at} />
                <ConsentFact label="Refund policy" value={registration.refund_policy_accepted_at} />
                <ConsentFact label="Privacy consent" value={registration.consent_accepted_at} />
              </dl>
            </DetailSection>
          </div>

          <aside className="space-y-5">
            <DetailSection title="Payment record">
              <dl className="space-y-3 text-xs">
                <DetailPrice label="Original subtotal" value={subtotal} />
                <DetailPrice
                  label="Coupon discount"
                  value={registration.discount_amount}
                  negative
                />
                <DetailPrice label="Final amount" value={registration.amount_due} total />
              </dl>
              <div className="mt-4 rounded-xl border border-border bg-background/50 p-3">
                <p className="text-[0.54rem] uppercase tracking-[0.15em] text-muted-foreground">
                  {registration.payment_method === "razorpay"
                    ? "Razorpay order ID"
                    : "Payment reference"}
                </p>
                <p className="mt-2 break-all font-mono text-xs text-foreground">
                  {demo
                    ? "DEMO — NOT CHARGED"
                    : (registration.razorpay_order_id ?? "Not available")}
                </p>
                {registration.razorpay_payment_id ? (
                  <>
                    <p className="mt-4 text-[0.54rem] uppercase tracking-[0.15em] text-muted-foreground">
                      Captured payment ID
                    </p>
                    <p className="mt-2 break-all font-mono text-xs text-foreground">
                      {registration.razorpay_payment_id}
                    </p>
                  </>
                ) : null}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {paymentMethodLabel(
                  registration.payment_method,
                  registration.payment_status,
                  registration.amount_due,
                )}{" "}
                · Submitted {formatDate(registration.created_at)}
              </p>
              {registration.payment_method === "cash" &&
              registration.payment_status === "pending" ? (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => onMarkPaid(registration)}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-primary-foreground disabled:opacity-60"
                >
                  <BadgeIndianRupee size={15} /> Confirm cash received
                </button>
              ) : null}
              {registration.payment_method === "razorpay" &&
              ["pending", "failed"].includes(registration.payment_status) ? (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => onApproveOnline(registration)}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-emerald-500 disabled:opacity-60"
                >
                  <ShieldCheck size={15} /> Verify payment &amp; approve
                </button>
              ) : null}
            </DetailSection>

            <DetailSection title="Notification delivery">
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className="rounded-lg border border-border bg-background/45 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[0.56rem] font-semibold uppercase tracking-[0.13em] text-foreground">
                        {notification.kind === "delegate_confirmation"
                          ? "Delegate email"
                          : "Admin email"}
                      </span>
                      <DeliveryBadge status={notification.status} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Attempts {notification.attempt_count}/{notification.max_attempts}
                      {notification.sent_at ? ` · ${formatDate(notification.sent_at)}` : ""}
                    </p>
                    {notification.last_error ? (
                      <p className="mt-2 break-words text-xs text-primary">
                        {notification.last_error}
                      </p>
                    ) : null}
                    {notification.status === "failed" ? (
                      <button
                        type="button"
                        disabled={retrying === notification.id}
                        onClick={() => void retry(notification)}
                        className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-primary/35 px-3 text-[0.55rem] font-semibold uppercase tracking-[0.12em] text-primary disabled:opacity-60"
                      >
                        <Send size={13} />
                        {retrying === notification.id ? "Retrying" : "Retry safely"}
                      </button>
                    ) : null}
                  </div>
                ))}
                {!notifications.length ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    No jobs for this registration appear in the recently loaded email queue. Search
                    Email deliveries for older jobs.
                  </p>
                ) : null}
              </div>
            </DetailSection>

            {["pending", "failed"].includes(registration.payment_status) ? (
              <button
                type="button"
                onClick={() => onDelete(registration)}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-primary/40 px-4 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-primary"
              >
                <Trash2 size={15} /> Delete unconfirmed draft
              </button>
            ) : (
              <p className="rounded-xl border border-border bg-background/45 p-3 text-xs leading-relaxed text-muted-foreground">
                Confirmed and refunded records are retained for payment reconciliation and audit.
              </p>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-background/35 p-4 sm:p-5">
      <h3 className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-primary">
        {title}
      </h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function DetailFact({
  label,
  value,
  breakAll = false,
}: {
  label: string;
  value: string;
  breakAll?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <dt className="text-[0.53rem] uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-xs text-foreground ${breakAll ? "break-all" : "break-words"}`}>
        {value}
      </dd>
    </div>
  );
}

function ConsentFact({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
      <dt className="inline-flex items-center gap-2 text-muted-foreground">
        {value ? (
          <Check size={14} className="text-emerald-500" />
        ) : (
          <X size={14} className="text-primary" />
        )}
        {label}
      </dt>
      <dd className="text-right text-foreground">{value ? formatDate(value) : "Not recorded"}</dd>
    </div>
  );
}

function DetailPrice({
  label,
  value,
  negative = false,
  total = false,
}: {
  label: string;
  value: number;
  negative?: boolean;
  total?: boolean;
}) {
  return (
    <div className={`ops-price-line ${total ? "border-t border-border pt-3" : ""}`}>
      <dt className={total ? "font-semibold text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className={total ? "font-display text-2xl text-accent" : "text-foreground"}>
        {negative && value ? "−" : ""}
        {formatMoney(value)}
      </dd>
    </div>
  );
}

function ConfirmCashDialog({
  registration,
  saving,
  onCancel,
  onConfirm,
}: {
  registration: Registration;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationDialog
      icon={BadgeIndianRupee}
      eyebrow="Payment confirmation"
      title="Confirm cash received?"
      description={`Confirm only after physically receiving ${formatMoney(registration.amount_due)} from ${registration.full_name} (${registration.delegate_id}). This activates the personal QR pass and queues confirmation messages.`}
      confirmLabel={saving ? "Confirming…" : "Yes, cash received"}
      busy={saving}
      tone="success"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

function OnlinePaymentApprovalDialog({
  registration,
  saving,
  onCancel,
  onConfirm,
}: {
  registration: Registration;
  saving: boolean;
  onCancel: () => void;
  onConfirm: (paymentId: string, reason: string) => void;
}) {
  const paymentInputRef = useRef<HTMLInputElement>(null);
  const [paymentId, setPaymentId] = useState("");
  const [reason, setReason] = useState("");
  const paymentIdValid = /^pay_[A-Za-z0-9]{8,64}$/.test(paymentId.trim());
  const reasonValid = reason.trim().length >= 10;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    paymentInputRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      handleDialogKey(event, paymentInputRef.current, () => {
        if (!saving) onCancel();
      });
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onCancel, saving]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentIdValid || !reasonValid || saving) return;
    onConfirm(paymentId.trim(), reason.trim());
  }

  return (
    <div className="ops-dialog-overlay fixed inset-0 z-[120] flex items-center justify-center bg-background/90 px-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-payment-approval-title"
        className="ops-dialog w-full rounded-2xl border border-emerald-500/30 bg-card p-6 shadow-2xl sm:p-7"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <ShieldCheck size={21} />
        </span>
        <p className="mt-5 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-emerald-500">
          Secure payment recovery
        </p>
        <h2
          id="online-payment-approval-title"
          className="mt-2 font-display text-3xl text-foreground"
        >
          Verify and approve this payment?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          This does not trust a screenshot or manually change the frontend. The server will ask
          Razorpay to confirm the payment is captured, belongs to order{" "}
          <span className="break-all font-mono text-foreground">
            {registration.razorpay_order_id}
          </span>
          , and exactly matches {formatMoney(registration.amount_due)}.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-5">
          <label className="block text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Razorpay Payment ID
            <input
              ref={paymentInputRef}
              value={paymentId}
              onChange={(event) => setPaymentId(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="pay_..."
              required
              pattern="pay_[A-Za-z0-9]{8,64}"
              className={`mt-2 ${inputClass} font-mono`}
            />
            {paymentId && !paymentIdValid ? (
              <span className="mt-2 block normal-case tracking-normal text-primary">
                Enter the captured Payment ID beginning with pay_.
              </span>
            ) : null}
          </label>

          <label className="block text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            Recovery note
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Example: Delegate contacted support after payment; settlement verified in Razorpay."
              minLength={10}
              maxLength={500}
              required
              className={`mt-2 min-h-28 resize-y ${inputClass}`}
            />
            <span className="mt-2 block normal-case tracking-normal text-muted-foreground">
              Saved in the private audit log. Do not paste card or banking details.
            </span>
          </label>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs leading-relaxed text-muted-foreground">
            If Razorpay reports anything other than a fully captured, matching payment, approval
            will be rejected and the ticket will remain inactive.
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={onCancel}
              className="min-h-11 rounded-lg border border-border px-5 text-xs font-semibold uppercase tracking-[0.15em] text-foreground disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !paymentIdValid || !reasonValid}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 text-xs font-semibold uppercase tracking-[0.15em] text-white disabled:opacity-50"
            >
              {saving ? <LoadingOrb /> : <ShieldCheck size={15} />}
              {saving ? "Verifying with Razorpay…" : "Verify & approve"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DeliveryBadge({ status }: { status: string }) {
  const style =
    status === "sent"
      ? "border-emerald-500/35 text-emerald-500"
      : status === "failed"
        ? "border-primary/40 text-primary"
        : status === "processing"
          ? "border-accent/35 text-accent"
          : "border-border text-muted-foreground";
  return (
    <span
      className={`rounded-full border px-2 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.08em] ${style}`}
    >
      {status === "sent" ? "Accepted" : status}
    </span>
  );
}

function EmailReceiptBadge({ state }: { state: string }) {
  const labels: Record<string, string> = {
    delivered: "Delivered to mail server",
    delivery_delayed: "Provider delayed",
    bounced: "Bounced",
    complained: "Spam complaint",
    failed: "Provider failed",
    suppressed: "Provider suppressed",
    sent: "Provider sent",
    untracked: "Receipt not tracked",
  };
  const tone =
    state === "delivered"
      ? "border-emerald-400/35 text-emerald-400"
      : ["bounced", "complained", "failed", "suppressed"].includes(state)
        ? "border-red-400/40 text-red-300"
        : state === "delivery_delayed"
          ? "border-amber-400/35 text-amber-300"
          : "border-border text-muted-foreground";
  return (
    <span className={`rounded-full border px-2 py-1 text-[0.65rem] font-semibold ${tone}`}>
      {labels[state] ?? labels.untracked}
    </span>
  );
}

function ConfirmationDialog({
  icon: Icon,
  eyebrow,
  title,
  description,
  confirmLabel,
  busy = false,
  tone = "danger",
  onCancel,
  onConfirm,
}: {
  icon: typeof Trash2;
  eyebrow: string;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  tone?: "danger" | "success";
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      handleDialogKey(event, cancelButtonRef.current, () => {
        if (!busy) onCancel();
      });
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [busy, onCancel]);

  return (
    <div className="ops-dialog-overlay fixed inset-0 z-[110] flex items-center justify-center bg-background/88 px-4 backdrop-blur-sm">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmation-dialog-title"
        className="ops-dialog w-full rounded-2xl border border-border bg-card p-6 shadow-2xl"
      >
        <span
          className={`inline-flex h-12 w-12 items-center justify-center rounded-full ${
            tone === "success" ? "bg-emerald-500/10 text-emerald-500" : "bg-primary/10 text-primary"
          }`}
        >
          <Icon size={21} />
        </span>
        <p className="mt-5 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-primary">
          {eyebrow}
        </p>
        <h2 id="confirmation-dialog-title" className="mt-2 font-display text-3xl text-foreground">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-11 rounded-lg border border-border px-5 text-xs font-semibold uppercase tracking-[0.15em] text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-xs font-semibold uppercase tracking-[0.15em] disabled:opacity-60 ${
              tone === "success"
                ? "bg-emerald-600 text-white"
                : "bg-primary text-primary-foreground"
            }`}
          >
            {busy ? <LoadingOrb /> : null}
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

function DeleteRegistrationDialog({
  registration,
  deleting,
  onCancel,
  onConfirm,
}: {
  registration: Registration;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      handleDialogKey(event, cancelButtonRef.current, () => {
        if (!deleting) onCancel();
      });
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [deleting, onCancel]);

  return (
    <div
      className="ops-dialog-overlay fixed inset-0 z-[100] flex items-center justify-center bg-background/85 px-4 backdrop-blur-sm"
      role="presentation"
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
        className="ops-dialog w-full rounded-2xl border border-primary/45 bg-card p-6 shadow-2xl"
      >
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Trash2 size={20} />
        </span>
        <h2 id="delete-title" className="mt-5 font-display text-3xl text-foreground">
          Delete this unconfirmed draft?
        </h2>
        <p id="delete-description" className="mt-3 text-sm leading-relaxed text-muted-foreground">
          This permanently removes the unconfirmed registration for{" "}
          <strong className="text-foreground">{registration.full_name}</strong> (
          {registration.delegate_id}), their Delegate Pass and QR access. This action cannot be
          undone.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-11 rounded-lg border border-border px-5 text-xs font-semibold uppercase tracking-[0.16em] text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="min-h-11 rounded-lg bg-primary px-5 text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground disabled:opacity-60"
          >
            {deleting ? <LoadingOrb /> : null}
            {deleting ? "Deleting…" : "Permanently delete draft"}
          </button>
        </div>
      </section>
    </div>
  );
}

function AuditLog({
  entries,
  previewMode,
  revision,
}: {
  entries: AuditEntry[];
  previewMode: boolean;
  revision: string;
}) {
  const [query, setQuery] = useState("");
  const searchQuery = auditSearchQuery(query);
  const [targetFilter, setTargetFilter] = useState("all");
  const targetTypes = [
    ...new Set([
      "session",
      "registration",
      "coupon",
      "announcement",
      "sponsor",
      "notification",
      ...entries.map((entry) => entry.target_type),
    ]),
  ];
  const filteredEntries = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      const matchesTarget = targetFilter === "all" || entry.target_type === targetFilter;
      const haystack =
        `${entry.action} ${entry.target_type} ${entry.target_id ?? ""}`.toLowerCase();
      return matchesTarget && (!needle || haystack.includes(needle));
    });
  }, [entries, searchQuery, targetFilter]);
  const result = useAdminPage({
    fetchPage: getAdminAuditPage,
    initialRecords: filteredEntries,
    query: searchQuery,
    status: targetFilter,
    previewMode,
    revision,
  });

  return (
    <section
      className="ops-audit-panel mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6"
      aria-label="Admin activity history"
    >
      <p className="ops-eyebrow">Activity</p>
      <h2 className="mt-2 font-display text-3xl text-foreground">Admin activity history</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Review sign-ins and changes to registrations, payments, coupons and messages. Open a record
        for its details. Times are shown in IST.
      </p>
      <div className="mt-5 grid gap-3 rounded-xl border border-border bg-background/35 p-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className="relative block">
          <span className="sr-only">Search admin activity</span>
          <Search
            size={15}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search action or target"
            className={`${inputClass} pl-11`}
          />
        </label>
        <FilterSelect label="Audit target" value={targetFilter} onChange={setTargetFilter}>
          <option value="all">All targets</option>
          {targetTypes.map((target) => (
            <option key={target} value={target}>
              {auditTarget(target)}
            </option>
          ))}
        </FilterSelect>
      </div>
      <div className="ops-audit-records" aria-busy={result.loading}>
        {result.records.map((entry) => (
          <AuditRecord key={entry.id} entry={entry} />
        ))}
        {!result.loading && !result.error && !result.total ? (
          <p className="py-6 text-sm text-muted-foreground">
            {entries.length
              ? "No admin actions match these filters."
              : "No admin actions recorded yet."}
          </p>
        ) : null}
      </div>
      <AdminPagination
        {...result}
        loadingLabel="Loading activity…"
        onPage={result.setPage}
        onRetry={result.reload}
      />
    </section>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      >
        {children}
      </select>
    </label>
  );
}

function paymentMethodLabel(method: string, status?: string, amountDue?: number) {
  return method === "cash"
    ? "Cash at entry (legacy)"
    : method === "razorpay"
      ? "Razorpay"
      : status === "paid" && amountDue === 0
        ? "Complimentary coupon"
        : "No payment / demo";
}

function whatsappHref(row: Registration) {
  const number = (row.phone ?? "").replace(/\D/g, "");
  const text = encodeURIComponent(
    `Hi ${row.full_name}, this is the CEREBREXIA registration team regarding ${row.delegate_id}.`,
  );
  return `https://wa.me/${number}?text=${text}`;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function formatTime(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function downloadCsv(rows: Registration[]) {
  const headers = [
    "Delegate ID",
    "Name",
    "Email",
    "Phone",
    "College",
    "Year of study",
    "City",
    "Fest edition",
    "Registration",
    "Selected events",
    "Event fees",
    "Promo code",
    "Notes",
    "Payment method",
    "Payment status",
    "Payment reference",
    "Original subtotal",
    "Discount",
    "Final amount",
    "Terms accepted at",
    "Refund policy accepted at",
    "Consent accepted at",
    "Submitted at",
  ];
  const values = rows.map((row) => {
    const selectedEvents = parseRegistrationEventSnapshots(row.selected_events);
    return [
      row.delegate_id,
      row.full_name,
      row.email,
      row.phone ?? "",
      row.college,
      row.profiles?.year_of_study ?? "",
      row.profiles?.city ?? "",
      row.fest_edition,
      row.registration_type,
      selectedEvents.map((event) => event.name).join(" | "),
      selectedEvents.map((event) => `${event.name}: ${event.fee}`).join(" | "),
      row.promo_code ?? "",
      row.notes ?? "",
      row.payment_method,
      row.payment_status,
      row.payment_status === "test_paid" && row.payment_method === "not_required"
        ? "DEMO — NOT CHARGED"
        : (row.razorpay_payment_id ?? row.razorpay_order_id ?? ""),
      String(registrationSubtotal(row.amount_due, row.discount_amount)),
      String(row.discount_amount),
      String(row.amount_due),
      row.terms_accepted_at ?? "",
      row.refund_policy_accepted_at ?? "",
      row.consent_accepted_at ?? "",
      row.created_at,
    ];
  });
  const csv = [headers, ...values].map((line) => line.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `cerebrexia-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
