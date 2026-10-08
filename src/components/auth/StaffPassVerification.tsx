import { useEffect, useState } from "react";
import { ShieldCheck, ShieldX, RefreshCw } from "lucide-react";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { Button } from "@/components/ui/button";
import { getStaffDelegatePass } from "@/lib/pass-staff.functions";

type ScanResult = Awaited<ReturnType<typeof getStaffDelegatePass>>;
export function StaffPassVerification({ token }: { token: string }) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [error, setError] = useState("");
  useEffect(() => {
    const clear = () => {
      if (document.hidden) setResult(null);
    };
    const timer = window.setTimeout(() => setResult(null), 60_000);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [result]);
  async function verify() {
    setResult(null);
    setError("");
    setBusy(true);
    try {
      setResult(await getStaffDelegatePass({ data: { token } }));
    } catch {
      setError("Verification unavailable. Do not admit until the registration can be checked.");
    } finally {
      setBusy(false);
    }
  }
  const details = result?.state === "checked" ? result.details : null;
  return (
    <section className="scan-staff-panel">
      <header>
        <div>
          <span className="scan-eyebrow">ORGANISED. VERIFIED. PRIVATE.</span>
          <h2>Organiser details</h2>
          <p>
            Private registration lookup only. The check-in team must use the scanner to record
            entry.
          </p>
          <a href="/team/scanner">Open team check-in →</a>
        </div>
        <Button onClick={() => void verify()} disabled={busy || !hydrated} variant="outline">
          {busy ? <LoadingOrb /> : <RefreshCw size={16} />}
          {details ? "Recheck details" : "Organiser: verify details"}
        </Button>
      </header>
      {result?.state === "unavailable" ? (
        <p role="alert" className="scan-error">
          Organiser verification is unavailable. Do not admit until the organiser service is ready.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="scan-error">
          {error}
        </p>
      ) : null}
      {result?.state === "unauthorised" ? (
        <p className="scan-login">
          Organiser sign-in is required.{" "}
          <a href="/cerebrexia-ops" target="_blank" rel="noopener noreferrer">
            Open organiser sign-in
          </a>
          , then return here and verify again. A participant Google account cannot unlock organiser
          details.
        </p>
      ) : null}
      {result?.state === "not_found" ? (
        <p className="scan-error">No matching registration. Do not admit.</p>
      ) : null}
      {details && result?.state === "checked" ? (
        <div className="scan-private-details">
          <div className="scan-verdict" data-valid={result.validity === "active"}>
            {result.validity === "active" ? <ShieldCheck /> : <ShieldX />}
            <div>
              <strong>
                {result.validity === "active" ? "Active registration" : "DO NOT ADMIT"}
              </strong>
              <p>
                {result.validity === "active"
                  ? "Registration is confirmed. This lookup does not authorise entry or check for prior admission. Use team check-in at the gate."
                  : `Current status: ${details.status}. This is not a valid entry pass.`}
              </p>
            </div>
          </div>
          <dl className="scan-details-grid">
            {[
              ["Full name", details.fullName],
              ["Delegate ID", details.delegateId],
              ["Contact email", details.email],
              ["Contact number", details.phone],
              ["College / institution", details.college],
              ["Year of study", details.yearOfStudy],
              ["City", details.city],
              ["Registration", details.registrationType],
              ["Payment status", details.status],
              ["Amount", `₹${details.amount.toLocaleString("en-IN")}`],
              ["Participants", String(details.participants)],
              [
                "Accommodation choice",
                details.accommodation === "campus"
                  ? "Campus stay requested"
                  : details.accommodation || "Not selected",
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || "Not recorded"}</dd>
              </div>
            ))}
          </dl>
          <h3>Selected access</h3>
          <p>
            {details.delegatePassIncluded
              ? "Three-day Delegate Pass included · Opening Night, Star Night and Pro Night"
              : "No Delegate Pass / Pronites included in this registration."}
          </p>
          <ul>
            {details.events.map((event, index) => (
              <li key={index}>
                <strong>{event.name}</strong>
                <span>{event.category}</span>
              </li>
            ))}
          </ul>
          {!details.events.length ? <p>No individual events selected.</p> : null}
          {details.pronites.length ? (
            <>
              <h3>Additional recorded Pronites</h3>
              <ul>
                {details.pronites.map((event, index) => (
                  <li key={index}>{event.name}</li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="scan-timestamp">
            Database checked at {new Date(result.checkedAt).toLocaleTimeString("en-IN")}. Details
            clear after one minute or when you leave this tab. Recheck before admission. This lookup
            does not record attendance.
          </p>
        </div>
      ) : null}
    </section>
  );
}
