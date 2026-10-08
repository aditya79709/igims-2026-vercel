import { useRef, useState } from "react";
import { LoadingOrb } from "@/components/ui/loading-orb";
import { approveGroupRoster, getAdminGroupRoster } from "@/lib/group-roster.functions";
import type { GroupRoster } from "@/lib/group-roster-types";
import "@/components/auth/group-roster.css";

export function GroupRosterReview({ previewMode }: { previewMode: boolean }) {
  const [code, setCode] = useState("");
  const [roster, setRoster] = useState<GroupRoster | null>(null);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const lock = useRef(false);
  async function run(approve = false) {
    if (previewMode || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const value =
        approve && roster
          ? await approveGroupRoster({
              data: { delegateId: roster.delegateId, version: roster.version },
            })
          : await getAdminGroupRoster({ data: { delegateId: code.trim().toUpperCase() } });
      setRoster(value);
      setMessage(
        !value
          ? "No group booking found."
          : approve
            ? "Individual passes issued. They are available in the booking owner’s My Pass."
            : "",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <details className="group-roster">
      <summary>Review group participants</summary>
      <p>
        Review all participant names and colleges before issuing individual QR passes. Approval
        never marks an unpaid booking as paid.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label>
          Booking Delegate ID
          <input
            required
            pattern="CRB26-[A-Z0-9]{6}"
            maxLength={12}
            placeholder="CRB26-ABC123"
            value={code}
            disabled={busy}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setRoster(null);
              setMessage("");
            }}
          />
        </label>
        <button
          disabled={busy || previewMode}
          className="inline-flex items-center justify-center gap-2"
        >
          {busy ? <LoadingOrb /> : null} Find group roster
        </button>
      </form>
      {message ? <p role="status">{message}</p> : null}
      {roster ? (
        <div>
          <p>
            {roster.delegateId} · {roster.paymentStatus} · {roster.members.length} of {roster.count}{" "}
            participants provided
          </p>
          <ol>
            {roster.members.map((m) => (
              <li key={m.id}>
                <strong>{m.fullName}</strong> · {m.college} · {m.status}
                {m.delegateId ? ` · ${m.delegateId}` : ""}
              </li>
            ))}
          </ol>
          {roster.members.length === roster.count &&
          roster.members.every((m) => m.status === "draft") &&
          roster.paymentStatus === "paid" ? (
            <form
              key={`${roster.delegateId}-${roster.version}`}
              onSubmit={(e) => {
                e.preventDefault();
                void run(true);
              }}
            >
              <label className="group-roster-consent">
                <input required type="checkbox" disabled={busy} /> I have reviewed all names and
                colleges. Issue one personal pass per participant and lock these details.
              </label>
              <button
                disabled={busy || previewMode}
                className="inline-flex items-center justify-center gap-2"
              >
                {busy ? <LoadingOrb /> : null} Approve roster and issue passes
              </button>
            </form>
          ) : (
            <p>Only complete, paid, unissued group rosters can be approved.</p>
          )}
        </div>
      ) : null}
    </details>
  );
}
