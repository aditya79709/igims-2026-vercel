import { useCallback, useEffect, useState } from "react";
import { RegistrationCelebration } from "@/components/registration/RegistrationCelebration";
import { passCanDisplayQr, passWalletKey } from "@/lib/pass-presentation";
import "@/components/auth/pass-wallet.css";
import localPassPreviewCss from "@/components/auth/local-pass-preview.css?url";
import walletPartnerCss from "@/components/site/edition-wallet-partners.css?url";
import { createFileRoute, Link } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import {
  ArrowRight,
  Building2,
  ChevronDown,
  Download,
  Eye,
  GraduationCap,
  LogOut,
  Mail,
  MailCheck,
  MapPin,
  Pencil,
  RefreshCw,
  Share2,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";

import cerebrexiaAvatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { DelegatePassCard } from "@/components/auth/DelegatePassCard";
import { GroupPassRoster } from "@/components/auth/GroupPassRoster";
import { GoogleSignInCard } from "@/components/auth/GoogleSignInCard";
import { ProfileCompletionDialog } from "@/components/auth/ProfileCompletionDialog";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { fest } from "@/data/festData";
import { useCerebrexiaAccount } from "@/hooks/use-cerebrexia-account";
import { resendRegistrationConfirmation, type ProfileRegistration } from "@/lib/profile.functions";

const downloadDelegateTicketPdf = createClientOnlyFn(async (registration: ProfileRegistration) => {
  const ticketPdf = await import("@/lib/ticket-pdf.client");
  return ticketPdf.downloadDelegateTicketPdf(registration);
});

const shareDelegateTicket = createClientOnlyFn(async (registration: ProfileRegistration) => {
  const ticketPdf = await import("@/lib/ticket-pdf.client");
  return ticketPdf.shareDelegateTicket(registration);
});

const title = `My Pass | ${fest.name}`;
const description = `Your secure ${fest.name} profile, registration status and personal event pass.`;

export const Route = createFileRoute("/profile")({
  validateSearch: (search: Record<string, unknown>): { preview?: "tickets"; pass?: string } => ({
    preview: search.preview === "tickets" ? "tickets" : undefined,
    pass:
      typeof search.pass === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(search.pass)
        ? search.pass
        : undefined,
  }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/profile" },
    ],
    links: [
      { rel: "canonical", href: "https://www.cognitoresources.in.net/profile" },
      ...(import.meta.env.DEV ? [{ rel: "stylesheet", href: localPassPreviewCss }] : []),
      { rel: "stylesheet", href: walletPartnerCss },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const search = Route.useSearch();
  const account = useCerebrexiaAccount("/profile");
  const [editing, setEditing] = useState(false);

  if (import.meta.env.DEV && search.preview === "tickets") {
    return <ProfileDesignPreview />;
  }

  return (
    <PageShell
      edition
      className={`pass-wallet-page edition-wallet-page ${import.meta.env.DEV ? "local-pass-preview" : ""}`}
      eyebrow="CEREBREXIA 2026 · Your account"
      title="My Pass"
      description="Your festival wallet. One place for your passes, entry QR and registration details."
      editorial
    >
      {account.status === "loading" ? (
        <AccountLoading />
      ) : account.status === "signed-out" || account.status === "error" ? (
        <div className="edition-wallet-entry">
          <aside className="edition-wallet-guide" aria-labelledby="wallet-guide-heading">
            <span className="edition-wallet-guide-label"><TicketCheck size={20} aria-hidden="true" /> Your festival wallet</span>
            <h2 id="wallet-guide-heading">Ready when<br />you arrive.</h2>
            <p>Find your registration, check your access and keep your entry QR close at hand.</p>
            <ol>
              <li><span>01</span><div><strong>Choose your pass</strong><p>Each registration has its own details and status.</p></div></li>
              <li><span>02</span><div><strong>Check your access</strong><p>See the Delegate Pass and events included in your registration.</p></div></li>
              <li><span>03</span><div><strong>Present your QR</strong><p>Once confirmed, enlarge your QR at the gate and carry a valid ID.</p></div></li>
            </ol>
            <Link to="/register" className="edition-wallet-register">Need a pass? Register here <ArrowRight size={16} aria-hidden="true" /></Link>
          </aside>
          <GoogleSignInCard className="edition-wallet-signin" account={account} returnTo="/profile" />
        </div>
      ) : account.user ? (
        <>
          <ProfileCompletionDialog
            account={account}
            open={!account.profileComplete || editing}
            onOpenChange={setEditing}
            onCompleted={() => setEditing(false)}
          />

          {account.profile ? (
            <div className="profile-atelier space-y-8">
              <ProfileIdentityCard
                name={account.profile.fullName}
                email={account.profile.email}
                college={account.profile.college}
                yearOfStudy={account.profile.yearOfStudy}
                city={account.profile.city}
                imageUrl={account.user.profileImageUrl ?? account.profile.profileImageUrl}
                busy={account.busy}
                onEdit={() => setEditing(true)}
                onSignOut={() => void account.signOut()}
              />

              <section
                id="ticket-wallet"
                className="profile-wallet-section"
                aria-labelledby="delegate-registration-heading"
              >
                <div className="profile-wallet-heading mb-5 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[0.58rem] font-semibold uppercase tracking-[0.25em] text-primary">
                      CEREBREXIA 2026
                    </p>
                    <h2
                      id="delegate-registration-heading"
                      className="mt-2 font-display text-3xl text-foreground sm:text-4xl"
                    >
                      {account.registrations.length
                        ? `Your passes (${account.registrations.length})`
                        : "Your CEREBREXIA Pass"}
                    </h2>
                  </div>
                  <div className="profile-wallet-toolbar flex flex-wrap gap-2">
                    {account.registrations.length ? (
                      <Button asChild>
                        <Link to="/register" search={{ new: "pass" }}>
                          Create another pass <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={account.busy}
                      onClick={() => void account.refresh()}
                    >
                      <RefreshCw aria-hidden="true" /> Refresh status
                    </Button>
                  </div>
                </div>

                {account.registrations.length ? (
                  <PassWallet
                    registrations={account.registrations}
                    preferredKey={search.pass}
                    onRefresh={account.refresh}
                  />
                ) : (
                  <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-7 sm:p-9">
                    <ShieldCheck aria-hidden="true" className="h-8 w-8 text-primary" />
                    <h3 className="mt-5 font-display text-3xl text-foreground">
                      No registration pass yet
                    </h3>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      Your profile is ready. Choose the Delegate Pass, individual events, or both;
                      your personal registration ID and confirmed QR will appear here automatically.
                    </p>
                    <Link
                      to="/register"
                      className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      Build registration <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                )}
              </section>

              {account.error ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                >
                  {account.error}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="min-h-72" aria-hidden="true" />
          )}
        </>
      ) : null}
    </PageShell>
  );
}

const profilePreviewRegistrations: ProfileRegistration[] = [
  {
    bookingIntentId: "preview-confirmed-pass",
    delegateId: "CRB26-DEMO01",
    passToken: "preview-secure-pass-token",
    festEdition: "CEREBREXIA 2026",
    fullName: "Aarav Sharma",
    phone: "+91 00000 00000",
    college: "Indira Gandhi Institute of Medical Sciences, Patna",
    registrationType: "Delegate Pass + Events",
    delegatePassIncluded: true,
    selectedEvents: [
      { id: "abhinay", name: "ABHINAY", category: "Cultural", fee: 299 },
      { id: "agora", name: "Agora", category: "Literary", fee: 199 },
    ],
    subtotal: 1697,
    discountAmount: 498,
    amountDue: 1199,
    paymentMethod: "not_required",
    paymentStatus: "test_paid",
    isDemo: true,
    confirmationEmailStatus: "sent",
    confirmationEmailSentAt: "2026-08-09T14:20:00.000Z",
    confirmationEmailCanResendAt: null,
    createdAt: "2026-08-09T13:42:00.000Z",
  },
  {
    bookingIntentId: "preview-pending-pass",
    delegateId: null,
    passToken: null,
    festEdition: "CEREBREXIA 2026",
    fullName: "Aarav Sharma",
    phone: "+91 98765 43210",
    college: "Indira Gandhi Institute of Medical Sciences, Patna",
    registrationType: "Individual Events",
    delegatePassIncluded: false,
    selectedEvents: [{ id: "athletics", name: "Athletics", category: "Sports", fee: 299 }],
    subtotal: 299,
    discountAmount: 0,
    amountDue: 299,
    paymentMethod: "razorpay",
    paymentStatus: "pending",
    isDemo: false,
    confirmationEmailStatus: null,
    confirmationEmailSentAt: null,
    confirmationEmailCanResendAt: null,
    createdAt: "2026-08-08T09:25:00.000Z",
  },
];

function ProfileDesignPreview() {
  const [celebrating, setCelebrating] = useState(false);
  const reveal = useCallback(() => {
    setCelebrating(false);
    window.requestAnimationFrame(() =>
      document.getElementById("ticket-wallet")?.scrollIntoView({ block: "start" }),
    );
  }, []);
  return (
    <PageShell
      edition
      className={`pass-wallet-page edition-wallet-page ${import.meta.env.DEV ? "local-pass-preview" : ""}`}
      eyebrow="Your personal pass wallet"
      title="My Pass"
      description="Your festival, all in one place. Keep your QR ready and the rest is yours to experience."
      editorial
    >
      <div className="pass-wallet-preview-note">
        <p>
          Local design preview · Sample data only. No payment, email or registration is created.
        </p>
        <Button variant="outline" onClick={() => setCelebrating(true)}>
          Preview confirmation animation
        </Button>
      </div>
      {celebrating ? (
        <RegistrationCelebration
          completion={{
            kind: "demo",
            registrationType: "Delegate Pass + Events",
            delegateId: "CRB26-DEMO01",
            amountDue: 1199,
          }}
          onContinue={reveal}
        />
      ) : null}
      <ProfileIdentityCard
        name="Aarav Sharma"
        email="sample@example.com"
        college="Indira Gandhi Institute of Medical Sciences, Patna"
        yearOfStudy="2nd year"
        city="Patna"
        imageUrl={null}
      />
      <section id="ticket-wallet" className="pass-wallet-section">
        <div className="edition-wallet-section-heading">
          <div><p>Pass collection</p><h2>Your registrations</h2></div>
          <p>Select a pass to see its details.</p>
        </div>
        <PassWallet registrations={profilePreviewRegistrations} onRefresh={async () => undefined} />
      </section>
    </PageShell>
  );
}

function registrationKey(registration: ProfileRegistration) {
  return passWalletKey(registration);
}

function passStatusLabel(registration: ProfileRegistration) {
  if (registration.isDemo) return "Demo only";
  if (registration.paymentStatus === "paid") return "Confirmed";
  if (registration.paymentStatus === "failed") return "Payment failed";
  if (registration.paymentStatus === "refunded") return "Refunded";
  if (registration.paymentStatus === "cancelled") return "Cancelled";
  return "Payment pending";
}

function PassWallet({
  registrations,
  onRefresh,
  preferredKey,
}: {
  preferredKey?: string;
  registrations: ProfileRegistration[];
  onRefresh: () => Promise<void>;
}) {
  const [selectedKey, setSelectedKey] = useState(
    () => preferredKey ?? (registrations[0] ? registrationKey(registrations[0]) : ""),
  );
  const [showAll, setShowAll] = useState(false);
  const selected =
    registrations.find(
      (registration) =>
        registrationKey(registration) === selectedKey || registration.delegateId === selectedKey,
    ) ?? registrations[0];

  useEffect(() => {
    if (!preferredKey) return;
    setSelectedKey(preferredKey);
    setShowAll(false);
    document.getElementById("ticket-wallet")?.scrollIntoView({ block: "start" });
  }, [preferredKey]);

  if (!selected) return null;

  return (
    <div className="profile-ticket-wallet pass-wallet-v2">
      <aside className="profile-ticket-index rounded-2xl border border-border bg-card p-3">
        <div className="profile-ticket-index-header flex items-center justify-between gap-3 px-2 pb-3 pt-1">
          <div>
            <p className="text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-primary">
              Choose a pass
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {registrations.length} registration{registrations.length === 1 ? "" : "s"}. View one at a time.
            </p>
          </div>
          <TicketCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        </div>
        <button
          className="profile-show-all"
          type="button"
          aria-pressed={showAll}
          aria-controls="pass-details"
          onClick={() => setShowAll((value) => !value)}
        >
          <TicketCheck size={16} aria-hidden="true" />
          {showAll ? "Show selected ticket" : "Show all tickets"}
        </button>
        <div role="group" aria-label="Choose your CEREBREXIA pass" className="profile-ticket-list">
          {registrations.map((registration, index) => {
            const key = registrationKey(registration);
            const active = !showAll && key === registrationKey(selected);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                aria-controls="pass-details"
                onClick={() => {
                  setSelectedKey(key);
                  setShowAll(false);
                  const details = document.getElementById("pass-details");
                  if (window.innerWidth > 900 && details && details.getBoundingClientRect().top < 100) {
                    details.scrollIntoView({ block: "start", behavior: "instant" });
                  }
                }}
                data-status={registration.paymentStatus}
                className={`profile-ticket-item rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-primary/55 bg-primary/10 shadow-[0_16px_38px_-28px_color-mix(in_oklab,var(--primary)_90%,transparent)]"
                    : "border-border bg-background/45 hover:border-primary/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.52rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Pass {registrations.length - index}
                  </span>
                  {index === 0 && !active ? (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[0.48rem] font-semibold uppercase tracking-[0.12em] text-primary">
                      Latest
                    </span>
                  ) : null}
                  {active ? <span className="profile-ticket-selected">Selected</span> : null}
                </div>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-foreground">
                  {registration.registrationType}
                </p>
                <p className="mt-2 font-mono text-[0.68rem] text-primary">
                  {registration.delegateId ?? "Awaiting confirmation"}
                </p>
                <p className="mt-2 text-[0.56rem] uppercase tracking-[0.12em] text-muted-foreground">
                  {passStatusLabel(registration)} · {registration.selectedEvents.length} event
                  {registration.selectedEvents.length === 1 ? "" : "s"}
                </p>
                <p className="mt-2 text-[0.54rem] uppercase tracking-[0.12em] text-muted-foreground/75">
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date(registration.createdAt))}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <div id="pass-details" className="profile-ticket-stage min-w-0 space-y-6">
        <p className="profile-ticket-selection" role="status" aria-live="polite">
          {showAll
            ? `Showing all ${registrations.length} tickets`
            : `Showing pass ${registrations.length - registrations.indexOf(selected)} of ${registrations.length}`}
        </p>
        {(showAll ? registrations : [selected]).map((registration) => (
          <article
            key={registrationKey(registration)}
            aria-label={
              showAll
                ? `Pass ${registrations.length - registrations.indexOf(registration)} details`
                : "Selected pass"
            }
            className="space-y-4"
          >
            <div className="profile-selected-ticket-bar flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <div>
                <p className="text-[0.52rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Registration details
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {registration.registrationType}
                </p>
              </div>
              <span
                data-status={registration.isDemo ? "demo" : registration.paymentStatus}
                className="wallet-status rounded-full border px-3 py-1 text-xs font-semibold"
              >
                {passStatusLabel(registration)}
              </span>
            </div>
            <div className="profile-pass-detail">
              <DelegatePassCard
                registration={registration}
                previewIncludedDays={import.meta.env.DEV}
              />
              <TicketActions registration={registration} />
            </div>
            {(registration.groupSize ?? 1) > 1 && registration.paymentStatus === "paid" ? (
              <GroupPassRoster registration={registration} />
            ) : null}
            {registration.paymentStatus === "paid" ? (
              <ConfirmationEmailControls registration={registration} onRefresh={onRefresh} />
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function TicketActions({ registration }: { registration: ProfileRegistration }) {
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = passCanDisplayQr(registration);

  async function download() {
    setBusy("download");
    setMessage(null);
    setError(null);
    try {
      const filename = await downloadDelegateTicketPdf(registration);
      setMessage(`${filename} downloaded.`);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Ticket download failed.");
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setBusy("share");
    setMessage(null);
    setError(null);
    try {
      setMessage(await shareDelegateTicket(registration));
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      setError(shareError instanceof Error ? shareError.message : "Ticket could not be shared.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="profile-ticket-actions rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Keep your pass ready</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Download your designed pass or share privately. Your PDF includes your name and entry QR
            — do not post it publicly.
          </p>
        </div>
        <div className="profile-ticket-action-buttons grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:justify-end">
          {ready && registration.passToken ? (
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/pass/$token" params={{ token: registration.passToken }}>
                <Eye aria-hidden="true" /> Verify status
              </Link>
            </Button>
          ) : (
            <Button type="button" variant="outline" disabled className="min-h-11">
              <Eye aria-hidden="true" /> Verify status
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={!ready || busy !== null}
            onClick={() => void download()}
            className="min-h-11"
          >
            {busy === "download" ? <LoadingOrb /> : <Download aria-hidden="true" />}
            Download PDF
          </Button>
          <Button
            type="button"
            disabled={!ready || busy !== null}
            onClick={() => void share()}
            className="min-h-11"
          >
            {busy === "share" ? <LoadingOrb /> : <Share2 aria-hidden="true" />}
            Share pass
          </Button>
        </div>
      </div>
      {!ready ? (
        <p className="mt-3 text-xs text-amber-500">
          These actions unlock only after the payment or complimentary registration is confirmed.
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-3 text-xs text-emerald-500">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function ConfirmationEmailControls({
  registration,
  onRefresh,
}: {
  registration: ProfileRegistration;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canResendAt = registration.confirmationEmailCanResendAt
    ? new Date(registration.confirmationEmailCanResendAt)
    : null;
  const rateLimited = Boolean(canResendAt && canResendAt.getTime() > Date.now());

  async function resend() {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      if (!registration.delegateId) throw new Error("This pass is not confirmed yet.");
      const result = await resendRegistrationConfirmation({
        data: { delegateId: registration.delegateId },
      });
      setMessage(result.message);
      await onRefresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Email could not be resent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profile-email-controls flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <MailCheck aria-hidden="true" className="h-4 w-4 text-primary" />
          Confirmation email
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {registration.confirmationEmailSentAt
            ? `Last sent ${new Date(registration.confirmationEmailSentAt).toLocaleString("en-IN")}.`
            : registration.confirmationEmailStatus === "failed"
              ? "Delivery is waiting for an automatic retry."
              : "Secure delivery is being prepared."}
          {rateLimited && canResendAt
            ? ` You can request another after ${canResendAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.`
            : " Resending never charges you again or changes your Delegate ID or QR."}
        </p>
        {message ? <p className="mt-2 text-xs text-emerald-500">{message}</p> : null}
        {error ? (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={busy || rateLimited}
        onClick={() => void resend()}
        className="min-h-11 shrink-0"
      >
        {busy ? <LoadingOrb /> : <Mail aria-hidden="true" />}
        Resend confirmation email
      </Button>
    </div>
  );
}

function AccountLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto flex min-h-72 max-w-xl flex-col items-center justify-center rounded-2xl border border-border bg-card p-8 text-center"
    >
      <LoadingOrb size={64} />
      <h2 className="mt-5 font-display text-3xl text-foreground">Loading your secure profile</h2>
      <p className="mt-3 text-sm text-muted-foreground">
        Checking your Google session and Delegate Registration…
      </p>
    </div>
  );
}

function ProfileIdentityCard({
  name,
  email,
  college,
  yearOfStudy,
  city,
  imageUrl,
  busy = false,
  onEdit,
  onSignOut,
}: {
  name: string;
  email: string;
  college: string;
  yearOfStudy: string;
  city: string;
  imageUrl: string | null;
  busy?: boolean;
  onEdit?: () => void;
  onSignOut?: () => void;
}) {
  return (
    <section className="profile-atelier-card profile-identity-card">
      <div className="wallet-identity-top">
        <div className="wallet-identity-person">
          <ProfileImage imageUrl={imageUrl} name={name} />
          <div>
            <p className="wallet-kicker">Your account</p>
            <h2>{name}</h2>
            <p className="wallet-identity-email">
              <Mail aria-hidden="true" size={14} />
              {email}
            </p>
          </div>
        </div>
        <div className="profile-identity-actions">
          <Button type="button" variant="outline" disabled={busy || !onEdit} onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit profile
          </Button>
          <Button type="button" variant="ghost" disabled={busy || !onSignOut} onClick={onSignOut}>
            <LogOut aria-hidden="true" /> Sign out
          </Button>
        </div>
      </div>
      <details className="wallet-account-details">
        <summary>
          Account details <ChevronDown aria-hidden="true" size={16} />
        </summary>
        <dl className="profile-identity-facts">
          <ProfileFact icon={Building2} label="College or institution" value={college} />
          <ProfileFact icon={GraduationCap} label="Year of study" value={yearOfStudy} />
          <ProfileFact icon={MapPin} label="City" value={city} />
        </dl>
      </details>
    </section>
  );
}

function ProfileImage({ imageUrl, name }: { imageUrl: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const source = !failed && imageUrl ? imageUrl : cerebrexiaAvatar;

  return (
    <img
      src={source}
      alt={imageUrl && !failed ? `${name}'s Google profile` : "CEREBREXIA crowned avatar"}
      width={160}
      height={160}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`profile-identity-avatar h-24 w-24 shrink-0 rounded-2xl border border-primary/35 bg-background/65 ${
        imageUrl && !failed ? "object-cover" : "object-contain p-2"
      }`}
    />
  );
}

function ProfileFact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/45 p-4">
      <dt className="inline-flex items-center gap-2 text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
        <Icon aria-hidden="true" className="h-4 w-4 text-primary" /> {label}
      </dt>
      <dd className="mt-2 break-words text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}
