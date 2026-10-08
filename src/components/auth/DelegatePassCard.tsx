import { useEffect, useRef, useState, type MouseEvent } from "react";
import { canonicalPassUrl } from "@/lib/pass-url";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Download,
  LockKeyhole,
  MapPin,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import cerebrexiaAvatar from "@/assets/cerebrexia-avatar-royal-384.png";
import { Button } from "@/components/ui/button";
import { LoadingOrb } from "@/components/ui/loading-orb";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fest } from "@/data/festData";
import { DELEGATE_PASS_DAYS } from "@/config/delegate-registration";
import { passCanDisplayQr, PASS_QR_OPTIONS } from "@/lib/pass-presentation";
import type { ProfileRegistration } from "@/lib/profile.functions";
import "./festival-pass.css";

export function DelegatePassCard({
  registration,
  bookingReference,
  previewIncludedDays = false,
}: {
  registration: ProfileRegistration;
  bookingReference?: string;
  previewIncludedDays?: boolean;
}) {
  const [qr, setQr] = useState<{ token: string; image: string } | null>(null);
  const [qrError, setQrError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const qrTrigger = useRef<HTMLButtonElement | null>(null);
  function openQr(event: MouseEvent<HTMLButtonElement>) {
    qrTrigger.current = event.currentTarget;
    setExpanded(true);
  }
  const passReady = passCanDisplayQr(registration);
  const demo = registration.isDemo;
  const qrImage = passReady && qr?.token === registration.passToken ? qr.image : "";
  const status = demo
    ? "Demo · not valid for entry"
    : registration.paymentStatus === "paid"
      ? "Confirmed"
      : registration.paymentStatus === "refunded"
        ? "Refunded · inactive"
        : registration.paymentStatus === "failed"
          ? "Payment failed"
          : registration.paymentStatus === "cancelled"
            ? "Cancelled · inactive"
            : "Awaiting confirmation";

  useEffect(() => {
    if (!passReady || !registration.passToken) return;
    let active = true;
    const token = registration.passToken;
    setQrError(false);
    void import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(canonicalPassUrl(token), PASS_QR_OPTIONS))
      .then((image) => {
        if (active) setQr({ token, image });
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [passReady, registration.passToken, retry]);

  return (
    <article
      className="festival-pass"
      data-status={registration.paymentStatus}
      aria-label={`${registration.fullName}'s CEREBREXIA pass`}
    >
      <header className="festival-pass-brand">
        <div>
          <span className="festival-pass-kicker">IGIMS Patna presents</span>
          <p>
            CEREBREXIA <span>2026</span>
          </p>
        </div>
        <span className="festival-pass-status" data-active={passReady && !demo}>
          <ShieldCheck size={15} aria-hidden="true" />
          {status}
        </span>
        {passReady ? (
          <button
            type="button"
            className="festival-pass-quick-qr"
            disabled={!qrImage}
            onClick={openQr}
            aria-haspopup="dialog"
            aria-expanded={expanded && Boolean(qrImage)}
          >
            <ScanLine size={16} aria-hidden="true" /> Show QR
          </button>
        ) : null}
      </header>
      <div className="festival-pass-art">
        <div>
          <span className="festival-pass-kicker">Your festival access</span>
          <h3>{registration.delegatePassIncluded ? "Delegate Pass" : "Event Pass"}</h3>
          <p>{registration.registrationType}</p>
        </div>
        <div className="festival-pass-crest">
          <img src={cerebrexiaAvatar} width={384} height={384} alt="CEREBREXIA crowned avatar" />
        </div>
      </div>
      <div className="festival-pass-date">
        <span>
          <CalendarDays size={16} aria-hidden="true" />
          {fest.dateDisplay}
        </span>
        <span>
          <MapPin size={16} aria-hidden="true" />
          IGIMS Patna
        </span>
      </div>
      <div className="festival-pass-main">
        <section className="festival-pass-owner">
          <span className="festival-pass-kicker">Issued to</span>
          <h4>{registration.fullName}</h4>
          <p>{registration.college}</p>
          <div className="festival-pass-id">
            <span className="festival-pass-kicker">Delegate ID</span>
            <strong>{registration.delegateId ?? "Available after confirmation"}</strong>
          </div>
        </section>
        <section className="festival-pass-scan" aria-label="Entry QR code">
          <span className="festival-pass-kicker">
            {demo ? "Demo QR · not valid for entry" : "Your entry QR"}
          </span>
          {qrImage ? (
            <button
              type="button"
              className="festival-pass-qr-button"
              onClick={openQr}
              aria-label="Enlarge entry QR"
              aria-haspopup="dialog"
              aria-expanded={expanded}
            >
              <img
                src={qrImage}
                width={720}
                height={720}
                alt={`${demo ? "Demo" : "Entry"} QR for ${registration.delegateId}`}
              />
            </button>
          ) : (
            <div className="festival-pass-qr-pending">
              {passReady && !qrError ? (
                <LoadingOrb
                  size={64}
                  theme={import.meta.env.DEV && previewIncludedDays ? "light" : "dark"}
                />
              ) : (
                <LockKeyhole size={28} aria-hidden="true" />
              )}
              <p role={passReady && !qrError ? "status" : undefined}>
                {!passReady
                  ? "QR locked until confirmation"
                  : qrError
                    ? "QR could not load"
                    : "Preparing your QR…"}
              </p>
              {passReady && qrError ? (
                <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
                  Retry QR
                </Button>
              ) : null}
            </div>
          )}
          {qrImage ? (
            <button className="festival-pass-enlarge" onClick={openQr} type="button">
              <ScanLine size={16} aria-hidden="true" />
              Enlarge for scanning
            </button>
          ) : null}
          <p className="festival-pass-entry-note">
            <strong>One QR. Your selected access.</strong>
            <br />
            Carry a valid college or government ID.
            <br />
            This pass is personal and non-transferable.
          </p>
          {(registration.groupSize ?? 1) > 1 ? (
            <p role="note">
              Group booking: {registration.groupSize} people. Individual participant identities must
              be confirmed by the organiser before gate check-in. This QR does not admit the whole
              group.
            </p>
          ) : null}
        </section>
        <div className="festival-pass-access">
          <span className="festival-pass-kicker">Your access</span>
          <p>
            <Check size={16} aria-hidden="true" />
            {registration.delegatePassIncluded ? "Three-day Delegate Pass" : "Selected events only"}
          </p>
          {registration.delegatePassIncluded ? (
            <span>Opening Night · Star Night · Pro Night</span>
          ) : (
            <span>Delegate Pass and Pronites are not included.</span>
          )}
          {import.meta.env.DEV && previewIncludedDays && registration.delegatePassIncluded ? (
            <ul className="local-pass-days" aria-label="Included festival days">
              {DELEGATE_PASS_DAYS.map(({ day, date }) => (
                <li key={day}>
                  <span>{day}</span>
                  <strong>{date}</strong>
                </li>
              ))}
            </ul>
          ) : null}
          <details open={registration.selectedEvents.length <= 3}>
            <summary>
              {registration.selectedEvents.length} selected event
              {registration.selectedEvents.length === 1 ? "" : "s"}
              <ArrowUpRight size={14} aria-hidden="true" />
            </summary>
            {registration.selectedEvents.length ? (
              <ul>
                {registration.selectedEvents.map((event) => (
                  <li key={event.id}>
                    <span>{event.name}</span>
                    <small>{event.category}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No individual events added.</p>
            )}
          </details>
        </div>
      </div>
      <footer className="festival-pass-footer">
        <div>
          <span className="festival-pass-kicker">
            {bookingReference
              ? "Included in group booking"
              : demo
                ? "Demo amount"
                : passReady
                  ? "Amount confirmed"
                  : "Amount due"}
          </span>
          <strong>
            {bookingReference ?? `₹${registration.amountDue.toLocaleString("en-IN")}`}
          </strong>
          {!bookingReference && registration.discountAmount > 0 ? (
            <small>
              Original subtotal ₹{registration.subtotal.toLocaleString("en-IN")} · ₹
              {registration.discountAmount.toLocaleString("en-IN")} discount
            </small>
          ) : null}
        </div>
        <p>
          <ShieldCheck size={16} aria-hidden="true" />
          {demo ? "Sample only. Not an entry pass." : "Validity checked by the backend at entry."}
        </p>
      </footer>
      <Dialog open={expanded && Boolean(qrImage)} onOpenChange={setExpanded}>
        <DialogContent
          className={`festival-qr-dialog${import.meta.env.DEV && previewIncludedDays ? " local-pass-qr-dialog" : ""}`}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            qrTrigger.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {demo ? "Demo QR · not valid for entry" : "Ready at the gate"}
            </DialogTitle>
            <DialogDescription>
              Show this code to the authorised check-in team with your identity card.
            </DialogDescription>
          </DialogHeader>
          <img
            className="festival-qr-full"
            src={qrImage || undefined}
            width={720}
            height={720}
            alt="Full-size entry QR"
          />
          <p className="festival-qr-name">
            {registration.fullName}
            <strong>{registration.delegateId}</strong>
          </p>
          <Button asChild variant="outline">
            <a href={qrImage} download={`CEREBREXIA-${registration.delegateId}-QR.png`}>
              <Download size={16} aria-hidden="true" />
              Download QR image
            </a>
          </Button>
          <p className="festival-qr-private">
            Your QR grants access to your pass. Keep it private; do not post it publicly.
          </p>
        </DialogContent>
      </Dialog>
    </article>
  );
}
