import { useMemo, useState } from "react";
import { LoadingOrb } from "@/components/ui/loading-orb";
import {
  Building2,
  Download,
  Mail,
  MessageCircle,
  Save,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";

import type { Tables } from "@/integrations/supabase/types";
import {
  deleteSponsorInquiry,
  getAdminSponsorPage,
  updateSponsorInquiry,
  type AdminSponsorInquiry,
} from "@/lib/admin.functions";
import { useAdminPage } from "./useAdminPage";
import { AdminPagination } from "./AdminPagination";
import { csvCell } from "@/lib/admin-records";

const statusOptions = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["in_discussion", "In discussion"],
  ["confirmed", "Confirmed"],
  ["declined", "Declined"],
  ["archived", "Archived"],
] as const;

const interestLabels: Record<string, string> = {
  title: "Title partnership",
  event: "Event partnership",
  hospitality: "Hospitality partnership",
  media: "Media partnership",
  community: "Community partnership",
  other: "Other collaboration",
};

const budgetLabels: Record<string, string> = {
  "under-50000": "Under ₹50,000",
  "50000-100000": "₹50,000–₹1,00,000",
  "100000-250000": "₹1,00,000–₹2,50,000",
  "250000-plus": "₹2,50,000+",
  discuss: "Prefer to discuss",
};

type SponsorStatus = (typeof statusOptions)[number][0];
type AuditEntry = Tables<"admin_audit_log">;

export function SponsorManager({
  inquiries,
  onChange,
  onAudit,
  onNotice,
  previewMode,
  revision,
}: {
  inquiries: AdminSponsorInquiry[];
  onChange: (rows: AdminSponsorInquiry[]) => void;
  onAudit: (entry: AuditEntry | null) => void;
  onNotice: (message: string) => void;
  previewMode: boolean;
  revision: string;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [draftStatuses, setDraftStatuses] = useState<Record<string, SponsorStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminSponsorInquiry | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return inquiries.filter((row) => {
      const matchesStatus = statusFilter === "all" || row.status === statusFilter;
      const haystack = [
        row.organisation,
        row.contact_name,
        row.work_email,
        row.phone,
        row.interest,
        row.budget_range ?? "",
        row.message,
        row.admin_notes ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!needle || haystack.includes(needle));
    });
  }, [inquiries, query, statusFilter]);
  const resultPage = useAdminPage({
    fetchPage: getAdminSponsorPage,
    initialRecords: filtered,
    query,
    status: statusFilter,
    previewMode,
    revision,
  });

  async function save(row: AdminSponsorInquiry) {
    if (previewMode) {
      onNotice("Preview only. No enquiry was changed.");
      return;
    }
    setSaving(row.id);
    onNotice("");
    try {
      const result = await updateSponsorInquiry({
        data: {
          id: row.id,
          status: draftStatuses[row.id] ?? (row.status as SponsorStatus),
          adminNotes: draftNotes[row.id] ?? row.admin_notes ?? "",
        },
      });
      setSaving(null);
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onChange(inquiries.map((item) => (item.id === result.inquiry.id ? result.inquiry : item)));
      onAudit(result.auditEntry);
      onNotice(`${result.inquiry.organisation} was updated.`);
      resultPage.reload();
    } catch {
      onNotice("The enquiry could not be saved. Please retry.");
    } finally {
      setSaving(null);
    }
  }

  async function permanentlyDelete() {
    if (!deleteTarget) return;
    if (previewMode) {
      onNotice("Preview only. No enquiry was deleted.");
      return;
    }
    setSaving(deleteTarget.id);
    try {
      const result = await deleteSponsorInquiry({ data: { id: deleteTarget.id } });
      setSaving(null);
      if (!result.ok) {
        onNotice(result.message);
        return;
      }
      onChange(inquiries.filter((item) => item.id !== result.id));
      onAudit(result.auditEntry);
      onNotice(`${deleteTarget.organisation}'s enquiry was permanently deleted.`);
      setDeleteTarget(null);
      resultPage.reload();
    } catch {
      onNotice("The enquiry could not be deleted. Please retry.");
    } finally {
      setSaving(null);
    }
  }

  function exportCsv() {
    const header = [
      "Created",
      "Organisation",
      "Contact",
      "Email",
      "Phone",
      "Interest",
      "Budget",
      "Status",
      "Message",
      "Admin notes",
    ];
    const body = resultPage.records.map((row) => [
      row.created_at,
      row.organisation,
      row.contact_name,
      row.work_email,
      row.phone,
      interestLabels[row.interest] ?? row.interest,
      row.budget_range ? (budgetLabels[row.budget_range] ?? row.budget_range) : "",
      row.status,
      row.message,
      row.admin_notes ?? "",
    ]);
    const csv = [header, ...body].map((columns) => columns.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `cerebrexia-sponsor-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-6" aria-labelledby="sponsors-admin-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-primary">
            Partnership pipeline
          </p>
          <h2 id="sponsors-admin-heading" className="mt-2 font-display text-3xl text-foreground">
            Sponsor enquiries
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Private leads submitted through the website. Contact details, notes and lifecycle status
            remain visible only to authenticated organisers.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={resultPage.loading || !resultPage.records.length}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-foreground hover:border-primary/45 disabled:opacity-50"
        >
          <Download size={15} /> Export this page
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Metric label="Matching enquiries" value={resultPage.total} icon={Building2} />
        <Metric
          label="New on this page"
          value={resultPage.records.filter((row) => row.status === "new").length}
          icon={UsersRound}
        />
        <Metric
          label="In discussion on this page"
          value={resultPage.records.filter((row) => row.status === "in_discussion").length}
          icon={MessageCircle}
        />
      </div>

      <div className="mt-5 grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_14rem]">
        <label className="relative block">
          <Search
            size={16}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <span className="sr-only">Search sponsor enquiries</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company, contact, email or notes"
            className="min-h-11 w-full rounded-xl border border-border bg-background/70 pl-11 pr-4 text-sm text-foreground outline-none focus:border-primary"
          />
        </label>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter sponsor enquiry status"
          className="min-h-11 rounded-xl border border-border bg-background/70 px-4 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="all">All statuses</option>
          {statusOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <AdminPagination {...resultPage} onPage={resultPage.setPage} onRetry={resultPage.reload} />
      <div className="mt-5 space-y-4">
        {resultPage.records.map((row) => {
          const status = draftStatuses[row.id] ?? (row.status as SponsorStatus);
          const message = encodeURIComponent(
            `Hello ${row.contact_name}, thank you for your interest in partnering with CEREBREXIA 2026.`,
          );
          return (
            <article
              key={row.id}
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start sm:p-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={status} />
                    <span className="text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                      Received {formatDate(row.created_at)}
                    </span>
                  </div>
                  <h3 className="mt-3 break-words font-display text-2xl text-foreground">
                    {row.organisation}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {row.contact_name} · {interestLabels[row.interest] ?? row.interest}
                  </p>
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-foreground/85">
                    {row.message}
                  </p>
                  <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Fact label="Email" value={row.work_email} />
                    <Fact label="Phone" value={row.phone} />
                    <Fact
                      label="Budget"
                      value={
                        row.budget_range
                          ? (budgetLabels[row.budget_range] ?? row.budget_range)
                          : "Not specified"
                      }
                    />
                    <Fact
                      label="Last contacted"
                      value={
                        row.last_contacted_at ? formatDate(row.last_contacted_at) : "Not recorded"
                      }
                    />
                  </dl>
                </div>
                <div className="grid min-w-48 grid-cols-2 gap-2 lg:grid-cols-1">
                  <a
                    href={`mailto:${row.work_email}?subject=CEREBREXIA%202026%20Partnership&body=${message}`}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-foreground hover:border-primary/45"
                  >
                    <Mail size={14} /> Email
                  </a>
                  <a
                    href={`https://wa.me/${row.phone.replace(/\D/g, "")}?text=${message}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border px-3 text-[0.56rem] font-semibold uppercase tracking-[0.12em] text-foreground hover:border-emerald-500/45"
                  >
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                </div>
              </div>
              <div className="grid gap-4 border-t border-border bg-background/35 p-5 lg:grid-cols-[13rem_minmax(0,1fr)_auto] lg:items-end sm:p-6">
                <label className="text-[0.58rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  Status
                  <select
                    value={status}
                    onChange={(event) =>
                      setDraftStatuses((current) => ({
                        ...current,
                        [row.id]: event.target.value as SponsorStatus,
                      }))
                    }
                    className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  >
                    {statusOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[0.58rem] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  Private organiser notes
                  <textarea
                    value={draftNotes[row.id] ?? row.admin_notes ?? ""}
                    onChange={(event) =>
                      setDraftNotes((current) => ({ ...current, [row.id]: event.target.value }))
                    }
                    maxLength={4000}
                    rows={3}
                    placeholder="Next action, proposal details or internal context"
                    className="mt-2 min-h-24 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm leading-6 text-foreground outline-none focus:border-primary"
                  />
                </label>
                <div className="flex gap-2 lg:flex-col">
                  <button
                    type="button"
                    disabled={saving === row.id}
                    onClick={() => void save(row)}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[0.58rem] font-semibold uppercase tracking-[0.13em] text-primary-foreground disabled:opacity-60"
                  >
                    {saving === row.id ? <LoadingOrb /> : <Save size={14} />}{" "}
                    {saving === row.id ? "Saving" : "Save"}
                  </button>
                  <button
                    type="button"
                    disabled={saving === row.id}
                    onClick={() => setDeleteTarget(row)}
                    aria-label={`Delete ${row.organisation} enquiry`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-500/30 px-4 text-[0.58rem] font-semibold uppercase tracking-[0.13em] text-red-500 hover:bg-red-500/5 disabled:opacity-60"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {!resultPage.loading && !resultPage.error && !resultPage.total ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <Building2 className="mx-auto text-muted-foreground" />
            <p className="mt-4 text-sm text-muted-foreground">
              No sponsor enquiries match this view.
            </p>
          </div>
        ) : null}
      </div>

      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-sponsor-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.58rem] uppercase tracking-[0.18em] text-red-500">
                  Permanent action
                </p>
                <h3
                  id="delete-sponsor-title"
                  className="mt-2 font-display text-2xl text-foreground"
                >
                  Delete this sponsor enquiry?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Close confirmation"
                className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              This permanently removes the enquiry from{" "}
              <strong className="text-foreground">{deleteTarget.organisation}</strong>. It cannot be
              recovered from the dashboard.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={saving === deleteTarget.id}
                onClick={() => setDeleteTarget(null)}
                className="min-h-11 rounded-xl border border-border text-xs font-semibold text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving === deleteTarget.id}
                onClick={() => void permanentlyDelete()}
                className="min-h-11 rounded-xl bg-red-600 text-xs font-semibold text-white disabled:opacity-60"
              >
                {saving === deleteTarget.id ? <LoadingOrb /> : null}
                {saving === deleteTarget.id ? "Deleting…" : "Yes, delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Building2;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <Icon size={18} className="text-primary" />
      <p className="mt-4 text-[0.56rem] uppercase tracking-[0.17em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 font-display text-3xl text-foreground">{value}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-background/45 p-3">
      <dt className="text-[0.53rem] uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-xs text-foreground">{value}</dd>
    </div>
  );
}

function StatusBadge({ status }: { status: SponsorStatus }) {
  const label = statusOptions.find(([value]) => value === status)?.[1] ?? status;
  const style =
    status === "confirmed"
      ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-500"
      : status === "declined"
        ? "border-red-500/30 bg-red-500/8 text-red-500"
        : status === "in_discussion"
          ? "border-amber-500/30 bg-amber-500/8 text-amber-500"
          : status === "new"
            ? "border-primary/30 bg-primary/8 text-primary"
            : "border-border bg-secondary text-muted-foreground";
  return (
    <span
      className={`rounded-full border px-2.5 py-1 text-[0.52rem] font-semibold uppercase tracking-[0.13em] ${style}`}
    >
      {label}
    </span>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}
