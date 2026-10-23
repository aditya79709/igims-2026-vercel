import { useCallback, useEffect, useRef, useState } from "react";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Camera, CameraOff, QrCode, ShieldCheck, MapPin } from "lucide-react";
import { getStaffAccess, loginStaff, logoutStaff, scanStaffPass } from "@/lib/staff.functions";
import type { StaffScanResult as AdmissionResult, StaffIdentity } from "@/lib/staff-types";
import { checkpointLabel } from "@/lib/checkpoint-label";
import { admissionDateInIndia } from "@/lib/admission-days";
import { EntryGuide } from "@/components/team/EntryGuide";
import "@/components/auth/staff-scanner.css";

export const Route = createFileRoute("/team/scanner")({
  head: () => ({
    meta: [
      { title: "Check-in Team | CEREBREXIA" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TeamScanner,
});
const resultCopy: Record<AdmissionResult["result"], [string, string]> = {
  accepted: ["Entry accepted", "Compare the participant’s name with their valid identity card."],
  already_used: ["Already checked in", "Do not admit again. The original check-in is shown below."],
  invalid_qr: ["Invalid QR", "Use the original CEREBREXIA pass. This is not a supported code."],
  expired: ["Pass expired", "Do not admit. Ask the organiser for assistance."],
  revoked: ["Pass revoked", "Do not admit. This entry is no longer valid."],
  wrong_event: ["Not valid for this entry", "Check that you selected the correct event and gate."],
  not_valid_today: ["Not valid today", "Do not admit. Daily passes work only on their matching date: 18, 19 or 20 December 2026, Indian Standard Time. Check your selected day."],
  ticket_not_found: ["QR not recognised", "No registration matches this reference. Do not admit."],
  unauthorized: ["Access denied", "Your team assignment is not active for this event and gate."],
  unapproved: [
    "Registration not confirmed",
    "Payment or organiser approval is still required. Do not admit.",
  ],
  identity_required: [
    "Group identity review needed",
    "Do not admit using a shared group QR. Refer this booking to the organiser.",
  ],
  rate_limited: ["Please pause briefly", "Too many checks. Wait one minute before scanning again."],
  disabled: ["Check-in is not open", "The organiser has not enabled entry recording."],
  server_error: [
    "Unable to confirm entry",
    "Do not assume entry succeeded. Retry this same QR; duplicate protection remains active.",
  ],
};
function TeamScanner() {
  const [access, setAccess] = useState<{ staff: StaffIdentity | null; enabled: boolean; serverNow?: string } | null>(
    null,
  );
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const [checkpointConfirmed, setCheckpointConfirmed] = useState(false);
  const [checkpointQuery, setCheckpointQuery] = useState("");
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<AdmissionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [accessRevision, setAccessRevision] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop: () => void } | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const locked = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  const starting = useRef(false);
  const assignment = access?.staff?.assignments[selected];
  const stop = useCallback(() => {
    generation.current += 1;
    controls.current?.stop();
    controls.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    if (mounted.current) setCamera(false);
  }, []);
  useEffect(() => {
    mounted.current = true;
    const onHide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      mounted.current = false;
      stop();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [stop]);
  useEffect(() => {
    let active = true;
    setAccess(null);
    setError("");
    stop();
    void getStaffAccess()
      .then((value) => {
        if (active) {
          setAccess(value);
          setError("");
          const today = "day:" + admissionDateInIndia(value.serverNow);
          const preferred = value.staff?.assignments.findIndex(item => item.eventKey === today) ?? -1;
          setSelected(Math.max(0, preferred));
          setCheckpointConfirmed(value.staff?.assignments.length === 1);
          setCheckpointQuery("");
        }
      })
      .catch(() => {
        if (active) setError("Team access could not be loaded. Retry or contact the organiser.");
      });
    return () => {
      active = false;
    };
  }, [accessRevision, stop]);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loginBusy) return;
    setLoginBusy(true);
    setError("");
    try {
      const response = await loginStaff({ data: { username, password } });
      if (response.ok) {
        setPassword("");
        setAccessRevision((value) => value + 1);
      } else setError(response.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in failed. Please retry.");
    } finally {
      setLoginBusy(false);
    }
  };
  const signOut = async () => {
    stop();
    setResult(null);
    locked.current = false;
    setManual("");
    setLoginBusy(true);
    setError("");
    try {
      await logoutStaff();
      setAccess({ staff: null, enabled: false });
      setPassword("");
    } catch {
      setError("Sign-out could not be confirmed. Please retry.");
    } finally {
      setLoginBusy(false);
    }
  };

  const submit = useCallback(
    async (qr: string) => {
      if (locked.current || !assignment || !access?.enabled || !checkpointConfirmed) return;
      locked.current = true;
      stop();
      if (!qr.trim() || qr.length > 256) {
        setResult({ result: "invalid_qr" });
        return;
      }
      setBusy(true);
      setError("");
      try {
        const value = await scanStaffPass({
          data: { qr: qr.trim(), eventKey: assignment.eventKey, gate: assignment.gate },
        });
        if (!mounted.current) return;
        setResult(value);
        setManual("");
        if (value.result === "accepted") navigator.vibrate?.([60, 40, 60]);
      } catch {
        if (mounted.current) setResult({ result: "server_error" });
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [assignment, access?.enabled, checkpointConfirmed, stop],
  );

  const start = async () => {
    if (
      starting.current ||
      camera ||
      locked.current ||
      !access?.enabled ||
      !assignment ||
      !checkpointConfirmed
    )
      return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera access needs HTTPS (or localhost). Use manual entry if a camera is unavailable.",
      );
      return;
    }
    starting.current = true;
    const version = ++generation.current;
    setError("");
    setCamera(true);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (!mounted.current || generation.current !== version) return;
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (!mounted.current || generation.current !== version) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      setCamera(true);
      const reader = new BrowserQRCodeReader(undefined, {
        delayBetweenScanAttempts: 180,
        delayBetweenScanSuccess: 1000,
      });
      const handle = await reader.decodeFromStream(
        media,
        video.current!,
        (decoded, _error, handle) => {
          if (decoded && !locked.current && mounted.current) {
            handle.stop();
            void submit(decoded.getText());
          }
        },
      );
      if (!mounted.current || version !== generation.current) handle.stop();
      else controls.current = handle;
    } catch (cause) {
      stop();
      if (mounted.current)
        setError(
          cause instanceof DOMException && cause.name === "NotAllowedError"
            ? "Camera permission was denied. Allow the camera in browser settings, or use manual entry."
            : "The camera could not start. Close other camera apps and retry, or use manual entry.",
        );
    } finally {
      starting.current = false;
    }
  };
  return (
    <main className="staff-scanner">
      <header>
        <Link to="/">
          CEREBREXIA <span>2026</span>
        </Link>
        <span>
          <ShieldCheck size={17} /> Check-in Team
        </span>
      </header>
      <h1>Ready at the gate.</h1>
      <p className="scanner-muted">
        Only a successful check by your check-in team records entry. Opening a pass link does not.
      </p>
      <div className="scanner-admission-policy">
        <span>18—20 DEC 2026</span>
        <p>One person. One entry per day. <strong>Across all gates · IST</strong></p>
      </div>
      {error ? (
        <p className="scanner-warning" role="alert">
          {error}
        </p>
      ) : null}
      {!access ? (
        <div>
          {!error ? (
            <p role="status" className="inline-flex items-center gap-2">
              <LoadingOrb /> Checking team access…
            </p>
          ) : null}
          {error ? <button onClick={() => setAccessRevision((v) => v + 1)}>Retry</button> : null}
        </div>
      ) : !access.staff ? (
        <form className="scanner-login" onSubmit={signIn}>
          <h2>Check-in Team Login</h2>
          <p className="scanner-muted">
            Use your individual team login provided by the organiser. Customer and admin logins do
            not grant scanner access.
          </p>
          <label className="scanner-field">
            Username
            <input
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={40}
              minLength={3}
              pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,39}"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loginBusy}
            />
          </label>
          <label className="scanner-field">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              maxLength={200}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loginBusy}
            />
          </label>
          <button type="submit" disabled={loginBusy}>
            {loginBusy ? <LoadingOrb /> : null}
            {loginBusy ? "Signing in…" : "Sign in to scanner"}
          </button>
          <p className="scanner-muted mt-4">
            Forgot your password? Ask the organiser to reset your team login.
          </p>
        </form>
      ) : (
        <>
          <div className="scanner-session">
            <div>
              <strong>{access.staff.displayName}</strong>
              <p className="scanner-muted">@{access.staff.username} · Scanner access only</p>
            </div>
            <button onClick={() => void signOut()} disabled={loginBusy || busy}>
              Sign out
            </button>
          </div>
          {!access ? (
            <p role="status">Waiting for team authorisation.</p>
          ) : !access.enabled ? (
            <div className="scanner-warning">
              <h2>Check-in is not open</h2>
              <p>
                Entry recording is temporarily disabled pending final QR testing and organiser
                activation.
              </p>
            </div>
          ) : !access.staff.assignments.length ? (
            <div className="scanner-warning">
              <h2>No gate assignment</h2>
              <p>Ask the organiser to assign your team account to an event and gate.</p>
            </div>
          ) : (
            <>
              {checkpointConfirmed && assignment ? (
                <section className="scanner-checkpoint" aria-label="Active checkpoint">
                  <MapPin size={22} aria-hidden="true" />
                  <div>
                    <p>Checking entry for</p>
                    <h2>{checkpointLabel(assignment.eventKey, assignment.eventName)}</h2>
                    <span>{assignment.gate}</span>
                  </div>
                  {access.staff.assignments.length > 1 ? (
                    <button
                      disabled={busy || camera || !!result}
                      onClick={() => {
                        stop();
                        setManual("");
                        setCheckpointConfirmed(false);
                        setCheckpointQuery("");
                      }}
                    >
                      Change checkpoint
                    </button>
                  ) : null}
                </section>
              ) : (
                <section className="scanner-checkpoint-setup">
                  <h2>Where are you checking people in?</h2>
                  <p>Choose once. Every scan will check this day or event until you change it.</p>
                  {access.staff.assignments.length > 6 ? (
                    <label className="scanner-field">
                      Find a checkpoint
                      <input
                        type="search"
                        value={checkpointQuery}
                        onChange={(e) => setCheckpointQuery(e.target.value)}
                        placeholder="Search event or gate"
                      />
                    </label>
                  ) : null}
                  <label className="scanner-field">
                    Event and gate
                    <select
                      aria-label="Event and gate"
                      value={selected}
                      disabled={busy || camera || !!result}
                      onChange={(e) => setSelected(Number(e.target.value))}
                    >
                      {access.staff.assignments.map((item, i) =>
                        i === selected ||
                        `${item.eventName} ${item.gate}`
                          .toLowerCase()
                          .includes(checkpointQuery.toLowerCase()) ? (
                          <option key={`${item.eventKey}:${item.gate}`} value={i}>
                            {checkpointLabel(item.eventKey, item.eventName)} / {item.gate}
                          </option>
                        ) : null,
                      )}
                    </select>
                  </label>
                  <button
                    disabled={!assignment || busy}
                    onClick={() => {
                      setCheckpointConfirmed(true);
                      setManual("");
                    }}
                  >
                    Use this checkpoint
                  </button>
                </section>
              )}
              {checkpointConfirmed ? (
                <>
                  {result ? (
                    <section
                      className="scanner-result"
                      data-result={result.result}
                      role="status"
                      aria-live="polite"
                    >
                      <ShieldCheck size={42} />
                      <h2>
                        {resultCopy[result.result][0]}
                        {["accepted", "already_used"].includes(result.result)
                          ? ` · ${checkpointLabel(assignment?.eventKey, result.details?.eventName ?? assignment?.eventName ?? "This checkpoint")}`
                          : ""}
                      </h2>
                      <p>{resultCopy[result.result][1]}</p>
                      {["accepted", "already_used"].includes(result.result) ? (
                        <p className="scanner-entry-note">
                          This result is for this checkpoint only. Other included days and events
                          have their own entry records.
                        </p>
                      ) : null}
                      {result.details ? (
                        <dl>
                          <dt>Participant</dt>
                          <dd>{result.details.fullName}</dd>
                          <dt>Delegate ID</dt>
                          <dd>{result.details.delegateId}</dd>
                          <dt>College</dt>
                          <dd>{result.details.college}</dd>
                          <dt>Entry</dt>
                          <dd>{checkpointLabel(assignment?.eventKey, result.details.eventName)}</dd>
                          <dt>Original check-in</dt>
                          <dd>
                            {new Date(result.details.checkedInAt).toLocaleString("en-IN", {
                              timeZone: "Asia/Kolkata",
                            })}{" "}
                            IST / {result.details.gate}
                          </dd>
                          <dt>Checked by</dt>
                          <dd className="scanner-recorded-by">{result.details.checkedInBy ?? "Previously authorised staff"}</dd>
                          <dt>Purchased access</dt>
                          <dd>
                            {result.details.delegatePassIncluded
                              ? "Three-day Delegate Pass"
                              : "Selected events only"}
                          </dd>
                          <dd>
                            {result.details.selectedEvents.join(", ") || "No additional events"}
                          </dd>
                        </dl>
                      ) : null}
                      <button
                        onClick={() => {
                          setResult(null);
                          locked.current = false;
                        }}
                      >
                        Scan next
                      </button>
                    </section>
                  ) : (
                    <>
                      <div className="scanner-viewfinder" data-active={camera}>
                        <video
                          ref={video}
                          muted
                          playsInline
                          autoPlay
                          aria-label="Rear camera QR viewfinder"
                        />
                        {!camera ? (
                          <span>
                            <QrCode size={58} /> Camera is off
                          </span>
                        ) : null}
                      </div>
                      <div className="scanner-actions">
                        <button disabled={!access.enabled || busy} onClick={() => void start()}>
                          {busy ? <LoadingOrb /> : <Camera size={18} />}
                          {busy ? "Verifying…" : "Start scanner"}
                        </button>
                        <button onClick={stop} disabled={!camera}>
                          <CameraOff size={18} />
                          Stop camera
                        </button>
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submit(manual);
                        }}
                        className="scanner-manual"
                      >
                        <label className="scanner-field">
                          Or paste the secure QR link/code
                          <input
                            autoComplete="off"
                            spellCheck={false}
                            placeholder="USB reader or secure QR link"
                            value={manual}
                            maxLength={256}
                            onChange={(e) => setManual(e.target.value)}
                            disabled={busy}
                          />
                        </label>
                        <button disabled={!access.enabled || busy || !manual}>
                          {busy ? <LoadingOrb /> : null}
                          Verify & admit
                        </button>
                      </form>
                    </>
                  )}
                </>
              ) : null}
            </>
          )}
        </>
      )}
      <footer>
        <EntryGuide />
        <p style={{ marginTop: 12 }}>
          Personal pass. First valid check-in wins. Always compare a valid identity card.
        </p>
      </footer>
    </main>
  );
}
