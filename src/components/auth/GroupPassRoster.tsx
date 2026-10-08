import { useRef, useState } from "react";
import type { ProfileRegistration } from "@/lib/profile.functions";
import type { GroupRoster } from "@/lib/group-roster-types";
import { getMyGroupRoster, saveMyGroupRoster } from "@/lib/group-roster.functions";
import { DelegatePassCard } from "./DelegatePassCard";
import { LoadingOrb } from "@/components/ui/loading-orb";
import "./group-roster.css";

export function GroupPassRoster({ registration }: { registration: ProfileRegistration }) {
  const [roster, setRoster] = useState<GroupRoster | null>(null);
  const [people, setPeople] = useState<{ fullName: string; college: string }[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [notice, setNotice] = useState(""),
    [selected, setSelected] = useState("");
  const locked = useRef(false);
  async function run(save = false) {
    if (locked.current || !registration.delegateId) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const value =
        save && roster
          ? await saveMyGroupRoster({
              data: {
                delegateId: registration.delegateId,
                version: roster.version,
                members: people,
              },
            })
          : await getMyGroupRoster({ data: { delegateId: registration.delegateId } });
      if (!value) throw new Error("No group roster is available for this booking.");
      setRoster(value);
      setPeople(
        value.members.length
          ? value.members.map(({ fullName, college }) => ({ fullName, college }))
          : Array.from({ length: value.count }, (_, i) => ({
              fullName: i ? "" : registration.fullName,
              college: registration.college,
            })),
      );
      setSelected(value.members.find((m) => m.status === "approved")?.id ?? "");
      if (save)
        setNotice("Saved for organiser review. Individual QR passes appear here after approval.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Please retry.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const issued = roster?.members.some((m) => m.status !== "draft");
  const member = roster?.members.find((m) => m.id === selected);
  return (
    <section className="group-roster" aria-labelledby="group-roster-title">
      <h3 id="group-roster-title">Individual group passes</h3>
      <p>
        One person, one QR. Add the names and colleges of all {registration.groupSize} participants
        for organiser review. No extra payment.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="inline-flex items-center justify-center gap-2"
      >
        {busy ? <LoadingOrb /> : null}
        {busy ? "Please wait…" : roster ? "Refresh group passes" : "Manage group participants"}
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {roster && !issued ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(true);
          }}
        >
          <div className="group-roster-people">
            {people.map((person, i) => (
              <fieldset key={i} disabled={busy}>
                <legend>Participant {i + 1}</legend>
                <label>
                  Full name (as on ID)
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={person.fullName}
                    onChange={(e) =>
                      setPeople((rows) =>
                        rows.map((r, n) => (n === i ? { ...r, fullName: e.target.value } : r)),
                      )
                    }
                  />
                </label>
                <label>
                  College / institution
                  <input
                    required
                    minLength={2}
                    maxLength={200}
                    value={person.college}
                    onChange={(e) =>
                      setPeople((rows) =>
                        rows.map((r, n) => (n === i ? { ...r, college: e.target.value } : r)),
                      )
                    }
                  />
                </label>
              </fieldset>
            ))}
          </div>
          <label className="group-roster-consent">
            <input type="checkbox" required /> I have permission to submit these details and confirm
            they match the participants’ IDs.
          </label>
          <button
            disabled={busy || roster.paymentStatus !== "paid"}
            className="inline-flex items-center justify-center gap-2"
          >
            {busy ? <LoadingOrb /> : null}
            Submit roster for review
          </button>
        </form>
      ) : null}
      {issued ? (
        <>
          <p>Names are locked after approval. Contact the organiser to correct an issued pass.</p>
          <label>
            Choose participant
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">Select a participant</option>
              {roster!.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.position}. {m.fullName} · {m.status}
                </option>
              ))}
            </select>
          </label>
          {member ? (
            <DelegatePassCard
              bookingReference={registration.delegateId ?? undefined}
              registration={{
                ...registration,
                groupSize: 1,
                fullName: member.fullName,
                college: member.college,
                delegateId: member.delegateId,
                passToken: member.passToken,
                registrationType: "Group member pass",
                paymentStatus: member.status === "approved" ? roster!.paymentStatus : "cancelled",
              }}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}
