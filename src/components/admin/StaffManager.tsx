import { useEffect, useRef, useState } from "react";
import { LoadingOrb } from "@/components/ui/loading-orb";
import {
  ShieldCheck,
  RefreshCw,
  ScanLine,
  Copy,
  KeyRound,
  Plus,
  Users,
  MapPin,
  ArrowRight,
  ChevronDown,
  Clock3,
} from "lucide-react";
import { eventCatalogue } from "@/data/eventCatalogue";
import { getStaffAdminPage, getStaffScanLogs, manageStaff } from "@/lib/staff.functions";
import type { StaffRow, ScanLogPage } from "@/lib/staff-types";
import { checkpointLabel } from "@/lib/checkpoint-label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import "./staff-manager.css";
import { GroupRosterReview } from "./GroupRosterReview";
import { EntryGuide } from "@/components/team/EntryGuide";

const choices = [
  ...[18, 19, 20].map((day) => ({
    key: `day:2026-12-${day}`,
    name: checkpointLabel(`day:2026-12-${day}`, `Festival day · ${day} December`),
  })),
  ...eventCatalogue.map((e) => ({ key: `event:${e.id}`, name: e.name })),
];
const accessScopes = [
  { key: "all_days", name: "All 3 festival days", count: 3 },
  { key: "all_events", name: "All published events", count: eventCatalogue.length },
  { key: "all", name: "All days & events", count: choices.length },
] as const;
type Change = Parameters<typeof manageStaff>[0]["data"];
const previewRows: StaffRow[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    username: "gate-a-demo",
    display_name: "Demo · Main gate team",
    active: true,
    created_at: "2026-09-09T00:00:00Z",
    assignments: [
      {
        eventKey: "day:2026-12-18",
        eventName: "Festival day · 18 December",
        gate: "Gate A",
        role: "scanner",
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    username: "event-team-demo",
    display_name: "Demo · Event coordinator",
    active: true,
    created_at: "2026-09-09T00:00:00Z",
    assignments: [],
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    username: "reserve-team-demo",
    display_name: "Demo · Reserve team",
    active: false,
    created_at: "2026-09-09T00:00:00Z",
    assignments: [],
  },
];

export function StaffManager({ previewMode }: { previewMode: boolean }) {
  const [tab, setTab] = useState<"staff" | "attendance" | "groups">("staff");
  const [historyFilter, setHistoryFilter] = useState({ date: "", gate: "", staff: "", query: "" });
  const [staffLookup, setStaffLookup] = useState("");
  const [staffOptions, setStaffOptions] = useState<StaffRow[]>([]);
  const [staffLookupError, setStaffLookupError] = useState(false);
  useEffect(() => {
    if (tab !== "attendance") return;
    let active = true;
    setStaffLookupError(false);
    if (previewMode) { setStaffOptions(previewRows); return; }
    const timer = setTimeout(() => {
      void getStaffAdminPage({ data: { page: 1, query: staffLookup } })
        .then(value => { if (active) setStaffOptions(value.records); })
        .catch(() => { if (active) { setStaffOptions([]); setStaffLookupError(true); } });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [tab, previewMode, staffLookup]);
  const [createOpen, setCreateOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1),
    [query, setQuery] = useState(""),
    [event, setEvent] = useState("");
  const [rows, setRows] = useState<StaffRow[]>([]),
    [total, setTotal] = useState(0);
  const [logs, setLogs] = useState<ScanLogPage>({ records: [], total: 0, accepted: 0 });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  const [username, setUsername] = useState(""),
    [name, setName] = useState("");
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const lock = useRef(false);
  const [confirm, setConfirm] = useState<{
    data: Change;
    title: string;
    description?: string;
  } | null>(null);
  const [secret, setSecret] = useState<{ username: string; password: string } | null>(null);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    if (tab === "groups") {
      setLoading(false);
      return;
    }
    if (previewMode) {
      const filtered = previewRows.filter((row) =>
        `${row.display_name} ${row.username}`.toLowerCase().includes(query.toLowerCase()),
      );
      setRows(filtered);
      setTotal(filtered.length);
      setLoading(false);
      return;
    }
    const timer = setTimeout(
      () =>
        void (
          tab === "staff"
            ? getStaffAdminPage({ data: { page, query } }).then((value) => {
                if (current) {
                  setRows(value.records);
                  setTotal(value.total);
                }
              })
            : getStaffScanLogs({ data: { page, event, ...historyFilter } }).then((value) => {
                if (current) setLogs(value);
              })
        )
          .catch((cause) => {
            if (current)
              setError(cause instanceof Error ? cause.message : "Unable to load team records.");
          })
          .finally(() => {
            if (current) setLoading(false);
          }),
      250,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [previewMode, tab, page, query, event, revision, historyFilter]);
  const mutate = async (data: Change) => {
    if (lock.current || previewMode) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await manageStaff({ data });
      setConfirm(null);
      setRevision((v) => v + 1);
      if (result.password)
        setSecret({
          username:
            data.action === "create"
              ? data.username
              : (rows.find((r) => r.id === result.id)?.username ?? "Team account"),
          password: result.password,
        });
      if (data.action === "create") {
        setCreateOpen(false);
        setExpanded(result.id);
        setUsername("");
        setName("");
        setPage(1);
        setQuery("");
      }
      setNotice(
        data.action === "assign" || data.action === "assign_scope"
          ? "Checkpoint access saved. Ask the team member to refresh their scanner. Existing entries are unchanged."
          : "Team access updated. Existing check-in history is preserved.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Change could not be confirmed. Refresh before retrying.",
      );
      setConfirm(null);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const count = tab === "staff" ? total : logs.total;
  return (
    <section className="staff-manager" aria-labelledby="staff-management-heading">
      <div className="staff-management-header">
        <div>
          <p className="staff-kicker">
            <ShieldCheck size={16} /> Organiser workspace
          </p>
          <h2 id="staff-management-heading">Team & Entry</h2>
          <p>The right person. The right checkpoint. A clear record of every entry.</p>
        </div>
        <div className="staff-header-actions">
          <EntryGuide />
          <a href="/team/scanner" target="_blank" rel="noreferrer">
            <ScanLine size={18} /> Open scanner <ArrowRight size={16} />
          </a>
        </div>
      </div>
      {previewMode ? (
        <p className="staff-notice">
          Design preview · Demo names are examples, not real accounts. Your live dashboard shows the
          team logins you create. No live changes can be saved here.
        </p>
      ) : null}
      <div className="staff-workflow" aria-label="Three steps to check-in">
        <div>
          <span>01</span>
          <p>
            <strong>Create a team login</strong>
            <small>One private login per person</small>
          </p>
          <Users size={20} />
        </div>
        <div>
          <span>02</span>
          <p>
            <strong>Assign a checkpoint</strong>
            <small>A day or event, plus its gate</small>
          </p>
          <MapPin size={20} />
        </div>
        <div>
          <span>03</span>
          <p>
            <strong>Scan. Check. Admit.</strong>
            <small>Every result saved in entry history</small>
          </p>
          <ScanLine size={20} />
        </div>
      </div>
      <details className="staff-how-it-works">
        <summary>One QR, multiple days and events. How does it work?</summary>
        <ol>
          <li>
            <strong>You assign access.</strong> Choose a specific day/event or “All days & events”,
            enter the gate name and confirm. This is scanner access only.
          </li>
          <li>
            <strong>Your team member signs in.</strong> Open the Check-in Scanner on their phone
            with their own username and password. Refresh it after changing permissions.
          </li>
          <li>
            <strong>Choose the entry being managed.</strong> Select the current day or event and
            gate, then tap Start scanner and allow the camera.
          </li>
          <li>
            <strong>The attendee shows My Pass.</strong> Scan their QR and compare the displayed
            name with their identity card. Only “Entry accepted” means admit them.
          </li>
          <li>
            <strong>Each entry is recorded.</strong> Scanning the same pass again for that day/event
            shows which day or event was already checked in. Other included entries stay available.
            Review results in Entry history.
          </li>
        </ol>
        <p>
          All-access coordinators still cannot admit an unpaid, refunded or wrong-event pass. Group
          members need separate approved QRs. A checkpoint means one day/event at a named gate.
          Permissions never add purchases to an attendee’s pass.
        </p>
      </details>
      <nav className="staff-tabs" aria-label="Team workspace sections">
        <button
          aria-pressed={tab === "staff"}
          onClick={() => {
            setTab("staff");
            setPage(1);
          }}
        >
          <Users size={17} /> Team logins
        </button>
        <button
          aria-pressed={tab === "attendance"}
          onClick={() => {
            setTab("attendance");
            setPage(1);
          }}
        >
          <Clock3 size={17} /> Entry history
        </button>
        <button
          aria-pressed={tab === "groups"}
          onClick={() => {
            setTab("groups");
            setPage(1);
          }}
        >
          <ShieldCheck size={17} /> Group review
        </button>
        <button
          className="staff-refresh"
          onClick={() => setRevision((v) => v + 1)}
          disabled={loading || busy || tab === "groups"}
          aria-label="Refresh team records"
        >
          {loading ? <LoadingOrb /> : <RefreshCw size={16} />} Refresh
        </button>
      </nav>
      {notice ? (
        <p className="staff-notice" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="staff-error" role="alert">
          {error}
        </p>
      ) : null}
      {tab === "staff" ? (
        <>
          <div className="staff-section-heading">
            <div>
              <h3>Your check-in team</h3>
              <p>Create logins here. Use Manage to assign or update access.</p>
            </div>
            <button className="staff-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={18} /> Create team login
            </button>
          </div>
          <Dialog
            open={createOpen}
            onOpenChange={(open) => {
              if (!busy) setCreateOpen(open);
            }}
          >
            <DialogContent className="staff-manager staff-access-dialog staff-create-dialog">
              <DialogHeader>
                <DialogTitle>Create Team Login</DialogTitle>
                <DialogDescription>
                  A private scanner login. This does not give access to the admin panel.
                </DialogDescription>
              </DialogHeader>
              <form
                className="staff-create"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate({
                    action: "create",
                    username: username.trim().toLowerCase(),
                    displayName: name.trim(),
                  });
                }}
              >
                <label>
                  Team member name
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={busy}
                    placeholder="Team member’s full name"
                  />
                </label>
                <label>
                  Username
                  <input
                    required
                    pattern="[a-z0-9][a-z0-9._-]{2,39}"
                    minLength={3}
                    maxLength={40}
                    autoCapitalize="none"
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    disabled={busy}
                    placeholder="e.g. gate-a-rohan"
                  />
                </label>
                <p className="staff-scope-hint">
                  A strong password is shown once after creation. Share it privately, then assign a
                  checkpoint.{previewMode ? " Saving is disabled in this design preview." : ""}
                </p>
                <button className="staff-primary" disabled={busy || previewMode}>
                  {busy ? <LoadingOrb /> : <KeyRound size={17} />}
                  {busy ? "Saving…" : "Create Team Login"}
                </button>
              </form>
            </DialogContent>
          </Dialog>
          <label className="staff-search">
            Search by name or username
            <input
              type="search"
              value={query}
              maxLength={80}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Name or username"
            />
          </label>
          {!loading && !error ? (
            <div className="staff-account-grid">
              {rows.map((row) => (
                <article className="staff-account" key={row.id} data-expanded={expanded === row.id}>
                  <header>
                    <span className="staff-person-icon" aria-hidden="true">
                      <Users size={22} />
                    </span>
                    <div className="staff-person-name">
                      <h3>{row.display_name}</h3>
                      <p>@{row.username}</p>
                    </div>
                    <div className="staff-account-status">
                      <span
                        data-active={row.active && row.assignments.length > 0}
                        data-pending={row.active && !row.assignments.length}
                        className="staff-state"
                      >
                        {!row.active
                          ? "Access paused"
                          : row.assignments.length
                            ? "Assigned"
                            : "Needs checkpoint"}
                      </span>
                      <small>
                        {row.assignments.length}{" "}
                        {row.assignments.length === 1 ? "checkpoint" : "checkpoints"}
                      </small>
                    </div>
                    <button
                      aria-expanded={expanded === row.id}
                      aria-controls={`team-access-${row.id}`}
                      aria-label={`Manage ${row.display_name}`}
                      onClick={() => setExpanded(expanded === row.id ? null : row.id)}
                    >
                      {expanded === row.id ? "Close" : "Manage"}
                      <ChevronDown size={16} />
                    </button>
                  </header>
                  {expanded === row.id ? (
                    <div id={`team-access-${row.id}`} className="staff-account-body">
                      <p className="staff-permission">Scanner only · No admin access</p>
                      <details
                        className="staff-assignment-details"
                        open={row.assignments.length <= 3 ? true : undefined}
                      >
                        <summary>Current checkpoints ({row.assignments.length})</summary>
                        <div className="staff-assignment-list">
                          {row.assignments.length ? (
                            row.assignments.map((a) => (
                              <div key={a.eventKey + a.gate}>
                                <span>
                                  {checkpointLabel(a.eventKey, a.eventName)}
                                  <small>{a.gate}</small>
                                </span>
                                <button
                                  disabled={busy || previewMode}
                                  aria-label={`Remove ${a.eventName} at ${a.gate}`}
                                  onClick={() =>
                                    setConfirm({
                                      title: `Remove ${a.gate} access for ${row.display_name}?`,
                                      description: `This removes ${a.eventName} at ${a.gate} only. Existing entry history stays saved.`,
                                      data: {
                                        action: "unassign",
                                        id: row.id,
                                        eventKey: a.eventKey,
                                        gate: a.gate,
                                      },
                                    })
                                  }
                                >
                                  Remove
                                </button>
                              </div>
                            ))
                          ) : (
                            <p>No gates assigned. This account cannot admit anyone yet.</p>
                          )}
                        </div>
                      </details>
                      <h4 className="staff-form-title">Add checkpoint access</h4>
                      <AssignmentForm
                        disabled={busy || !row.active}
                        onAdd={(key, gate) => {
                          const scope = accessScopes.find((s) => "scope:" + s.key === key);
                          if (scope) {
                            setConfirm({
                              title: `Give ${row.display_name} ${scope.name.toLowerCase()} access?`,
                              description: `Allow ${scope.count} current days/events at ${gate}. Scanner permissions only: attendee purchases and existing assignments stay unchanged. Events published later need a new grant.`,
                              data: { action: "assign_scope", id: row.id, scope: scope.key, gate },
                            });
                          } else
                            setConfirm({
                              title: `Assign ${choices.find((c) => c.key === key)?.name ?? "checkpoint"} to ${row.display_name}?`,
                              description: `Gate: ${gate}. Other permissions and attendee purchases stay unchanged.`,
                              data: { action: "assign", id: row.id, eventKey: key, gate },
                            });
                        }}
                      />
                      <details className="staff-security-actions">
                        <summary>Login & security settings</summary>
                        <footer>
                          <button
                            disabled={busy || previewMode}
                            onClick={() =>
                              setConfirm({
                                title: `Reset ${row.display_name}’s password and sign out their devices?`,
                                data: { action: "reset", id: row.id },
                              })
                            }
                          >
                            Reset password
                          </button>
                          <button
                            disabled={busy || previewMode}
                            onClick={() =>
                              setConfirm({
                                title: `${row.active ? "Disable" : "Enable"} ${row.display_name}’s team access?`,
                                data: { action: "state", id: row.id, active: !row.active },
                              })
                            }
                          >
                            {row.active ? "Disable access" : "Enable access"}
                          </button>
                        </footer>
                      </details>
                    </div>
                  ) : null}
                </article>
              ))}
              {!rows.length ? <p>No team members found. Create a login above.</p> : null}
            </div>
          ) : null}
        </>
      ) : tab === "groups" ? (
        <div className="staff-group-panel">
          <h3>Group participant review</h3>
          <p>
            Keep group checks separate from everyday gate operations. Review the booking before
            issuing personal passes; existing server approval rules still apply.
          </p>
          <GroupRosterReview previewMode={previewMode} />
        </div>
      ) : (
        <>
          <div className="staff-section-heading">
            <div>
              <h3>Entry history</h3>
              <p>Who scanned, where it happened, and the result. Records are never removed here.</p>
            </div>
          </div>
          <div className="staff-attendance-summary">
            <strong>{logs.accepted}</strong>
            <span>
              Successful entries matching your filters
              <small>Counts event entries, not unique attendees.</small>
            </span>
          </div>
          <label className="staff-search">
            Filter by day or event
            <select
              value={event}
              onChange={(e) => {
                setEvent(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All days and events</option>
              {choices.map((c) => (
                <option value={c.key} key={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="staff-history-filters">
            <label>Scan date · IST<input type="date" value={historyFilter.date} onChange={e => { setHistoryFilter(v => ({ ...v, date: e.target.value })); setPage(1); }} /></label>
            <label>Gate<input maxLength={60} placeholder="Exact gate name" value={historyFilter.gate} onChange={e => { setHistoryFilter(v => ({ ...v, gate: e.target.value })); setPage(1); }} /></label>
            <label>Participant<input type="search" maxLength={80} placeholder="Name or Delegate ID" value={historyFilter.query} onChange={e => { setHistoryFilter(v => ({ ...v, query: e.target.value })); setPage(1); }} /></label>
            <label>Scanned by<select value={historyFilter.staff} onChange={e => { setHistoryFilter(v => ({ ...v, staff: e.target.value })); setPage(1); }}>
              <option value="">All staff</option>
              {historyFilter.staff && !staffOptions.some(row => row.id === historyFilter.staff) ? <option value={historyFilter.staff}>Selected staff member</option> : null}
              {staffOptions.map(row => <option key={row.id} value={row.id}>{row.display_name} · @{row.username}</option>)}
            </select></label>
            <label>Find staff by name or username<input type="search" maxLength={80} placeholder="Search staff (up to 25 matches)" value={staffLookup} onChange={e => setStaffLookup(e.target.value)} /></label>
            {staffLookupError ? <p role="alert">Staff list unavailable. Search again to retry.</p> : null}
            <button type="button" onClick={() => { setHistoryFilter({ date: "", gate: "", staff: "", query: "" }); setEvent(""); setPage(1); }}>Clear filters</button>
          </div>
          {!loading && !error ? (
            <div className="staff-log-list">
              {logs.records.map((row) => (
                <article key={row.id}>
                  <div>
                    <strong>{row.delegateId ?? "No matching pass"}</strong>
                    <span className="staff-state" data-active={row.result === "accepted"}>
                      {row.result === "accepted"
                        ? "Entry accepted"
                        : row.result === "already_used"
                          ? "Already checked in"
                          : row.result.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p>
                    {row.staffName ?? "Previously authorised team member"} · {row.gate}
                  </p>
                  <p>{row.participantName}</p>
                  <p>{choices.find((c) => c.key === row.event_key)?.name ?? row.event_key}</p>
                  <time>
                    {new Date(row.scanned_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{" "}
                    IST
                  </time>
                  {row.result === "already_used" && row.originalCheckedInAt ? (
                    <p className="staff-original-entry">Original admission: {row.originalGate} · {row.originalStaffName ?? "Previously authorised staff"} · {new Date(row.originalCheckedInAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>
                  ) : null}
                </article>
              ))}
              {!logs.records.length ? <p>No scans recorded for this filter.</p> : null}
            </div>
          ) : null}
        </>
      )}
      {loading ? (
        <p role="status" className="inline-flex items-center gap-2">
          <LoadingOrb /> Loading private records…
        </p>
      ) : null}
      {tab !== "groups" ? (
        <div className="staff-pagination">
          <button disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {Math.max(1, Math.ceil(count / 25))} · {count} records
          </span>
          <button disabled={page * 25 >= count || loading} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      ) : null}
      <Dialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirm(null);
        }}
      >
        <DialogContent className="staff-access-dialog max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>
              {confirm?.description ??
                "Password resets and account state changes end active team sessions. Existing attendance is never deleted."}
              {previewMode ? " This is a local preview; saving is disabled." : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="staff-dialog-actions">
            <button onClick={() => setConfirm(null)} disabled={busy}>
              Cancel
            </button>
            <button
              disabled={busy || previewMode}
              onClick={() => confirm && void mutate(confirm.data)}
            >
              {busy ? <LoadingOrb /> : null}
              {busy
                ? "Saving…"
                : confirm?.data.action === "assign_scope"
                  ? "Confirm access"
                  : "Confirm change"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!secret}
        onOpenChange={(open) => {
          if (!open) setSecret(null);
        }}
      >
        <DialogContent className="staff-access-dialog max-w-md">
          <DialogHeader>
            <DialogTitle>Team login ready</DialogTitle>
            <DialogDescription>
              Copy and share privately. This password will not be shown again after you close this
              window. Team members must not use your admin password.
            </DialogDescription>
          </DialogHeader>
          <div className="staff-secret">
            <p>
              Username: <strong>{secret?.username}</strong>
            </p>
            <code>{secret?.password}</code>
            <button
              onClick={() =>
                void navigator.clipboard
                  .writeText(
                    `Check-in Team Login\nUsername: ${secret?.username}\nPassword: ${secret?.password}\nSign in: https://www.cognitoresources.in.net/team/scanner`,
                  )
                  .then(() => setNotice("Team login copied. Share it privately."))
                  .catch(() =>
                    setNotice("Clipboard unavailable. Select and copy the login manually."),
                  )
              }
            >
              <Copy size={16} /> Copy team login
            </button>
          </div>
          <button className="staff-secret-close" onClick={() => setSecret(null)}>
            I have saved it securely
          </button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
function AssignmentForm({
  disabled,
  onAdd,
}: {
  disabled: boolean;
  onAdd: (event: string, gate: string) => void;
}) {
  const [event, setEvent] = useState(choices[0].key),
    [gate, setGate] = useState("");
  const [mode, setMode] = useState("single");
  const [search, setSearch] = useState("");
  const scope = accessScopes.find((s) => "scope:" + s.key === event);
  const visibleChoices = choices.filter(
    (c) => c.name.toLowerCase().includes(search.toLowerCase()) || c.key === event,
  );
  return (
    <form
      className="staff-assignment-form"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(event, gate.trim());
      }}
    >
      <label className="staff-assignment-wide">
        How much access?
        <select
          aria-label="How much access?"
          disabled={disabled}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            setEvent(e.target.value === "single" ? choices[0].key : e.target.value);
            setSearch("");
          }}
        >
          <option value="single">One day or event · Recommended for gate teams</option>
          {accessScopes.map((s) => (
            <option key={s.key} value={"scope:" + s.key}>
              {s.name} ({s.count})
            </option>
          ))}
        </select>
      </label>
      {mode === "single" ? (
        <>
          <label>
            Find a day or event
            <input
              type="search"
              value={search}
              disabled={disabled}
              placeholder="Search checkpoint names"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            Day or event
            <select
              aria-label="Day or event"
              disabled={disabled}
              value={event}
              onChange={(e) => setEvent(e.target.value)}
            >
              {visibleChoices.map((c) => (
                <option value={c.key} key={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      <label className="staff-assignment-wide">
        Gate or entrance name
        <input
          required
          pattern=".*\S.*"
          maxLength={60}
          disabled={disabled}
          value={gate}
          onChange={(e) => setGate(e.target.value)}
          placeholder="e.g. Main Gate"
        />
      </label>
      {scope ? (
        <p className="staff-scope-hint">
          {scope.count} permissions at this gate · Scanner only, not admin. Review before saving.
        </p>
      ) : null}
      <p className="staff-scope-hint">
        The scanner checks one selected checkpoint at a time. Other days and events on the visitor’s
        QR remain independent.
      </p>
      <button className="staff-primary" disabled={disabled || !gate.trim()}>
        Review checkpoint access <ArrowRight size={16} />
      </button>
    </form>
  );
}
