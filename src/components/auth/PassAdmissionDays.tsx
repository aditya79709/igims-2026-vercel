import { useEffect, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { admissionDates, type PassAdmissionSnapshot } from "@/lib/admission-days";
import { getPassAdmissionDays } from "@/lib/pass-admission.functions";

const labels = {
  upcoming: "Upcoming",
  available: "Ready today",
  checked_in: "Checked in",
  expired: "Day ended",
  revoked: "Inactive",
};
export function PassAdmissionDays({ delegateId, demo }: { delegateId: string; demo: boolean }) {
  const [snapshot, setSnapshot] = useState<PassAdmissionSnapshot | null>(null);
  const [busy, setBusy] = useState(!demo);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (demo) return;
    let active = true;
    let running = false;
    const refresh = async () => {
      if (running || document.hidden) return;
      running = true;
      setBusy(true);
      setError(false);
      try {
        const value = await getPassAdmissionDays({ data: { delegateId } });
        if (active) {
          setSnapshot(value);
          setError(!value);
        }
      } catch {
        if (active) {
          setSnapshot(null);
          setError(true);
        }
      } finally {
        running = false;
        if (active) setBusy(false);
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [delegateId, demo, revision]);
  return (
    <section className="pass-admission-days" aria-label="Daily entry status">
      <div className="pass-days-heading">
        <div>
          <span className="festival-pass-kicker">Your three days</span>
          <p>18–20 December 2026 · IST</p>
        </div>
        {!demo && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setRevision((v) => v + 1)}
            aria-label="Refresh entry status"
          >
            <RefreshCw size={16} />
          </button>
        )}
      </div>
      <ol className="pass-day-grid">
        {admissionDates.map((date, index) => {
          const entry = snapshot?.days.find((day) => day.date === date);
          const status = !error && !busy ? entry?.status : undefined;
          return (
            <li key={date} data-entry-status={status ?? "unknown"}>
              <span>DAY 0{index + 1}</span>
              <strong>
                <time dateTime={date}>{date.slice(-2)}</time>
                <small> DEC</small>
              </strong>
              <p>
                {status === "checked_in" && <Check size={13} aria-hidden="true" />}
                {demo
                  ? "Sample only"
                  : busy
                    ? "Checking…"
                    : status
                      ? labels[status]
                      : "Not confirmed"}
              </p>
              {entry?.checkedInAt && status === "checked_in" && (
                <small>
                  {entry.gate} ·{" "}
                  {new Date(entry.checkedInAt).toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  IST
                </small>
              )}
            </li>
          );
        })}
      </ol>
      <p className="pass-days-policy">
        One entry per included day, across all gates. The same QR works again on the next included
        date.
      </p>
      {demo ? (
        <p className="pass-days-feedback">Demo status — not connected to gate records.</p>
      ) : error ? (
        <p className="pass-days-feedback" role="alert">
          Status unavailable. Refresh to check; this is not confirmation of entry.
        </p>
      ) : (
        snapshot && (
          <p className="pass-days-feedback">
            Last checked{" "}
            {new Date(snapshot.serverNow).toLocaleTimeString("en-IN", {
              timeZone: "Asia/Kolkata",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            IST. Gate verification is final.
          </p>
        )
      )}
    </section>
  );
}
