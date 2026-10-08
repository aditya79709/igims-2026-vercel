import { useMemo, useState } from "react";
import { RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { getAdminAccountPage } from "@/lib/admin.functions";
import type { AdminAccount } from "@/lib/admin-accounts";
import { useAdminPage } from "./useAdminPage";
import { AdminPagination } from "./AdminPagination";

const previewAccounts: AdminAccount[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    fullName: "Preview account — signed in only",
    email: "preview@example.invalid",
    emailVerified: true,
    profileComplete: false,
    college: null,
    yearOfStudy: null,
    city: null,
    phone: null,
    registrationCount: 0,
    confirmedCount: 0,
    pendingCount: 0,
    createdAt: "2026-09-06T10:00:00Z",
    lastSignInAt: "2026-09-06T10:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    fullName: "Preview delegate",
    email: "delegate@example.invalid",
    emailVerified: true,
    profileComplete: true,
    college: "Example College",
    yearOfStudy: "Third Year",
    city: "Patna",
    phone: "Not a real number",
    registrationCount: 3,
    confirmedCount: 2,
    pendingCount: 1,
    createdAt: "2026-09-05T10:00:00Z",
    lastSignInAt: "2026-09-06T10:00:00Z",
  },
];

function date(value: string | null) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not recorded"
    : parsed.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export function AccountManager({
  previewMode,
  revision,
}: {
  previewMode: boolean;
  revision: string;
}) {
  const [query, setQuery] = useState("");
  const result = useAdminPage<AdminAccount>({
    fetchPage: getAdminAccountPage,
    initialRecords: previewMode ? previewAccounts : [],
    query: "",
    previewMode,
    revision,
  });
  const visible = useMemo(
    () =>
      result.records.filter((row) =>
        [row.fullName, row.email, row.college, row.city, row.phone]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [result.records, query],
  );

  return (
    <section className="mt-6 min-w-0" aria-labelledby="accounts-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-sm text-accent">
            <Users size={16} /> Account directory
          </p>
          <h2 id="accounts-heading" className="mt-2 font-display text-3xl text-foreground">
            Signed-in accounts
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Everyone with a website account appears here, even without a booking. Signing in is not
            a confirmed registration. College, city and phone appear only after the person supplies
            them; Google does not provide their phone number.
          </p>
        </div>
        <button
          type="button"
          onClick={result.reload}
          disabled={result.loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm text-foreground disabled:opacity-50"
        >
          <RefreshCw size={16} aria-hidden="true" /> Refresh accounts
        </button>
      </div>
      <div className="mt-5 rounded-xl border border-border bg-card p-4">
        <label
          htmlFor="account-page-search"
          className="mb-2 flex items-center gap-2 text-sm text-foreground"
        >
          <Search size={16} aria-hidden="true" /> Search this page
        </label>
        <input
          id="account-page-search"
          type="search"
          value={query}
          maxLength={120}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, email, college, city or supplied phone"
          className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base text-foreground"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          25 accounts per page. Use Next for older accounts. Dates are shown in IST.
        </p>
      </div>
      <AdminPagination
        {...result}
        onPage={(page) => {
          setQuery("");
          result.setPage(page);
        }}
        onRetry={result.reload}
      />
      {!result.loading && !result.error && visible.length === 0 && (
        <p
          role="status"
          className="rounded-xl border border-border p-6 text-sm text-muted-foreground"
        >
          {query
            ? "No accounts match on this page. Clear the search or check another page."
            : "No accounts found."}
        </p>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {visible.map((row) => (
          <article
            key={row.id}
            className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-lg font-semibold text-foreground">
                  {row.fullName || "Name not provided"}
                </h3>
                <p className="mt-1 break-all text-sm text-muted-foreground">
                  {row.email || "Email not provided"}
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1.5 text-xs ${row.confirmedCount ? "border-emerald-500/30 text-emerald-300" : "border-amber-500/30 text-amber-200"}`}
              >
                {row.confirmedCount
                  ? "Confirmed registration"
                  : row.registrationCount
                    ? "No confirmed registration"
                    : "No registration yet"}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="rounded-lg border border-border px-2 py-1.5">
                {row.profileComplete ? "Profile saved" : "Profile incomplete"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5">
                <ShieldCheck size={13} />
                {row.emailVerified ? "Email verified" : "Email unverified"}
              </span>
            </div>
            <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {[
                ["College", row.college || "Not provided"],
                [
                  "Year / city",
                  [row.yearOfStudy, row.city].filter(Boolean).join(" · ") || "Not provided",
                ],
                ["Latest registration phone", row.phone || "Not provided"],
                ["Last sign-in · IST", date(row.lastSignInAt)],
                ["Account created · IST", date(row.createdAt)],
                [
                  "Bookings",
                  `${row.registrationCount} total · ${row.confirmedCount} confirmed · ${row.pendingCount} pending`,
                ],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 break-words text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
