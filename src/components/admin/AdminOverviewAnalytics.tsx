import { useId } from "react";
import { Users, CircleDollarSign, TicketCheck, UserCheck } from "lucide-react";
import {
  CartesianGrid,
  Bar,
  BarChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AdminOverview } from "@/lib/admin-records";

const number = new Intl.NumberFormat("en-IN");
const axisNumber = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const dayLabel = (date: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${date}T12:00:00+05:30`));

/** Summary totals are whole-database aggregates, never the currently loaded page. */
export function AdminOverviewAnalytics({ overview }: { overview: AdminOverview }) {
  const analytics = overview.analytics;
  const headingId = useId();
  const stats = [
    {
      label: "People signed in",
      value: analytics ? number.format(analytics.signedInAccounts) : "Unavailable",
      detail: analytics
        ? `${number.format(analytics.accounts)} accounts created · not active sessions`
        : "Account reporting is not available yet",
      icon: Users,
    },
    {
      label: "Paying customers",
      value: analytics ? number.format(analytics.paidPurchasers) : "Unavailable",
      detail: "Distinct booking owners with a positive paid amount",
      icon: UserCheck,
    },
    {
      label: "Confirmed bookings",
      value: number.format(overview.paid),
      detail: analytics
        ? `${number.format(analytics.paidRegistrations)} paid · ${number.format(analytics.complimentaryRegistrations)} complimentary`
        : "Includes complimentary bookings; excludes demos",
      icon: TicketCheck,
    },
    {
      label: "Recorded revenue",
      value: money.format(overview.recordedRevenue),
      detail: "Paid bookings only · not a bank settlement report",
      icon: CircleDollarSign,
    },
  ];
  const states = [
    { label: "Confirmed", value: overview.paid, tone: "confirmed" },
    { label: "Pending payment", value: overview.pending, tone: "pending" },
    { label: "Failed payment", value: overview.failed, tone: "failed" },
    { label: "Demo / test", value: overview.demo, tone: "demo" },
  ];
  const maximum = Math.max(1, ...states.map((state) => state.value));
  const newAccounts = analytics?.daily.reduce((sum, day) => sum + day.accounts, 0);
  const newBookings = analytics?.daily.reduce((sum, day) => sum + day.registrations, 0);

  return (
    <div className="ops-analytics">
      <div className="ops-kpi-grid" aria-label="Whole-database festival totals">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <article className="ops-kpi" key={label}>
            <div className="ops-kpi-label">
              <span>{label}</span>
              <Icon size={18} aria-hidden="true" />
            </div>
            <p className="ops-kpi-value">{value}</p>
            <p className="ops-kpi-detail">{detail}</p>
          </article>
        ))}
      </div>

      {!analytics && (
        <p role="status" className="ops-reporting-notice">
          {overview.analyticsUnavailableReason ||
            "Account and daily reporting are unavailable. Existing registration totals remain available."}{" "}
          Missing reporting is never displayed as zero.
        </p>
      )}
      {analytics && analytics.paidPurchasers === 0 && analytics.paidRegistrations > 0 && (
        <p className="ops-reporting-notice">
          Confirmed positive-value bookings exist without linked customer accounts. Review those
          registrations to reconcile their owners; they are not invented as signed-in customers.
        </p>
      )}

      <div className="ops-report-grid">
        <section className="ops-report-panel" aria-labelledby={headingId}>
          <div className="ops-report-heading">
            <div>
              <p className="ops-eyebrow">Audience & bookings</p>
              <h3 id={headingId}>Last 30 days</h3>
            </div>
            <span className="ops-period">IST · daily</span>
          </div>
          {analytics ? (
            <>
              <p className="ops-report-summary">
                {number.format(newAccounts!)} new accounts · {number.format(newBookings!)}{" "}
                registrations
              </p>
              <div
                className="ops-trend-chart"
                role="img"
                aria-label="Daily new accounts and registrations. Exact values are in the expandable table below."
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart
                    data={analytics.daily}
                    margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
                    accessibilityLayer
                  >
                    <CartesianGrid stroke="#ffffff14" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={dayLabel}
                      minTickGap={35}
                      stroke="#a9a5af"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <YAxis
                      width={60}
                      tickFormatter={(value) => axisNumber.format(Number(value))}
                      allowDecimals={false}
                      stroke="#a9a5af"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <Tooltip
                      formatter={(value, name) => [number.format(Number(value)), name]}
                      labelFormatter={(label) => dayLabel(String(label))}
                      contentStyle={{
                        background: "#19191f",
                        border: "1px solid #ffffff25",
                        borderRadius: 12,
                        color: "#f5f2ed",
                        fontSize: 13,
                      }}
                    />
                    <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 16 }} />
                    <Line
                      name="New accounts"
                      dataKey="accounts"
                      stroke="#a0d9ca"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      name="Registrations"
                      dataKey="registrations"
                      stroke="#e2c69b"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="ops-data-details">
                <summary>View daily figures</summary>
                <div
                  className="ops-data-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Daily figures table"
                >
                  <table>
                    <caption className="sr-only">
                      Daily counts in India Standard Time. Revenue is grouped by payment
                      confirmation date.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Accounts</th>
                        <th scope="col">Bookings</th>
                        <th scope="col">Paid</th>
                        <th scope="col">Free</th>
                        <th scope="col">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.daily.map((day) => (
                        <tr key={day.date}>
                          <th scope="row">{dayLabel(day.date)}</th>
                          <td>{number.format(day.accounts)}</td>
                          <td>{number.format(day.registrations)}</td>
                          <td>{number.format(day.paidRegistrations)}</td>
                          <td>{number.format(day.complimentaryRegistrations)}</td>
                          <td>{money.format(day.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              {analytics.undatedPaidRegistrations > 0 && (
                <p className="ops-report-footnote">
                  {analytics.undatedPaidRegistrations} paid bookings have no payment timestamp. They
                  are included in all-time revenue, but not the daily payment figures.
                </p>
              )}
            </>
          ) : (
            <p className="ops-report-empty">
              A daily graph will appear when the secure reporting aggregate is available. No sample
              graph is used for live data.
            </p>
          )}
        </section>

        <section className="ops-report-panel" aria-label="Registration status breakdown">
          <div className="ops-report-heading">
            <div>
              <p className="ops-eyebrow">Booking health</p>
              <h3>Every registration, accounted for</h3>
            </div>
          </div>
          <p className="ops-report-summary">
            {number.format(overview.registrations)} total · across all loaded and older records
          </p>
          <dl className="ops-status-bars">
            {states.map((state) => (
              <div key={state.label} className={`ops-status-row ops-status-${state.tone}`}>
                <div>
                  <dt>{state.label}</dt>
                  <dd>{number.format(state.value)}</dd>
                </div>
                <div className="ops-status-track" aria-hidden="true">
                  <span style={{ width: `${(state.value / maximum) * 100}%` }} />
                </div>
              </div>
            ))}
          </dl>
          <p className="ops-report-footnote">
            Bookings are not individual attendees. Group participants and each event/day entitlement
            stay attached to the booking.
          </p>
        </section>
        {analytics && (
          <section
            className="ops-report-panel ops-revenue-panel"
            aria-label="Daily recorded revenue"
          >
            <div className="ops-report-heading">
              <div>
                <p className="ops-eyebrow">Recorded payments</p>
                <h3>Revenue over the last 30 days</h3>
              </div>
              <span className="ops-period">INR · IST</span>
            </div>
            <p className="ops-report-summary">
              Grouped by confirmation date, not bank settlement. Exact values remain in View daily
              figures.
            </p>
            <div
              className="ops-trend-chart"
              role="img"
              aria-label="Daily recorded revenue in rupees. Exact values are in View daily figures above."
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={analytics.daily}
                  margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
                  accessibilityLayer
                >
                  <CartesianGrid stroke="#ffffff14" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={dayLabel}
                    minTickGap={45}
                    stroke="#a9a5af"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <YAxis
                    width={72}
                    tickFormatter={(value) => `₹${axisNumber.format(Number(value))}`}
                    stroke="#a9a5af"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    labelFormatter={(label) => dayLabel(String(label))}
                    formatter={(value) => [money.format(Number(value)), "Recorded revenue"]}
                    contentStyle={{
                      background: "#19191f",
                      border: "1px solid #ffffff25",
                      borderRadius: 12,
                      color: "#f5f2ed",
                      fontSize: 13,
                    }}
                  />
                  <Bar
                    name="Recorded revenue"
                    dataKey="revenue"
                    fill="#d6bc86"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={24}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {analytics.undatedPaidRegistrations > 0 && (
              <p className="ops-report-footnote">
                {number.format(analytics.undatedPaidRegistrations)} paid bookings lack a
                confirmation timestamp and cannot appear in this daily chart.
              </p>
            )}
          </section>
        )}
      </div>

      <details className="ops-definitions ops-data-details">
        <summary>What these numbers mean</summary>
        <dl>
          <div>
            <dt>People signed in</dt>
            <dd>
              Accounts with a recorded sign-in, counted once. This is not website visitors or
              currently online users.
            </dd>
          </div>
          <div>
            <dt>Paying customers</dt>
            <dd>
              Distinct booking owners with at least one confirmed, positive-value booking. Free and
              demo bookings are excluded.
            </dd>
          </div>
          <div>
            <dt>Confirmed bookings</dt>
            <dd>
              Paid and complimentary registrations. A group booking can represent more than one
              participant.
            </dd>
          </div>
          <div>
            <dt>Daily figures</dt>
            <dd>
              Accounts and registrations use their creation date; daily paid/free bookings and
              revenue use payment confirmation time in IST.
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
