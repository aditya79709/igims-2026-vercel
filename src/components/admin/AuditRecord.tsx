import { useEffect, useId, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  auditAction,
  auditLabel,
  auditScalar,
  auditTarget,
  visibleAuditDetails,
} from "./audit-presentation";

type Entry = {
  action: string;
  target_type: string;
  target_id: string | null;
  created_at: string;
  details: unknown;
};

function DetailValue({ value, field = "" }: { value: unknown; field?: string }) {
  if (Array.isArray(value)) {
    if (!value.length) return <span className="ops-audit-empty">No items</span>;
    return (
      <ol className="ops-audit-list">
        {value.map((item, index) => (
          <li key={index}>
            <DetailValue value={item} field={field} />
          </li>
        ))}
      </ol>
    );
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) return <span className="ops-audit-empty">No fields to display</span>;
    return (
      <dl className="ops-audit-fields">
        {entries.map(([key, item]) => (
          <div key={key} className="ops-audit-field">
            <dt>{auditLabel(key)}</dt>
            <dd className={typeof item === "number" ? "ops-audit-number" : undefined}>
              <DetailValue value={item} field={key} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return <span className="ops-audit-value">{auditScalar(value, field)}</span>;
}

export function AuditRecord({ entry }: { entry: Entry }) {
  const titleId = useId();
  const [ready, setReady] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState("");
  useEffect(() => setReady(true), []);
  const details = visibleAuditDetails(entry.details);
  const timestamp = new Date(entry.created_at);
  const validDate = !Number.isNaN(timestamp.getTime());
  const recorded = validDate
    ? `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(timestamp)} IST`
    : entry.created_at;
  const hasDetails =
    details.value !== null &&
    details.value !== undefined &&
    (typeof details.value !== "object" ||
      Array.isArray(details.value) ||
      Object.keys(details.value).length > 0);

  async function copyId() {
    if (!entry.target_id) return;
    try {
      await navigator.clipboard.writeText(entry.target_id);
      setCopyFeedback("ID copied");
    } catch {
      setCopyFeedback("Copy unavailable. Select the ID to copy it.");
    }
  }

  return (
    <article className="ops-audit-record" aria-labelledby={titleId}>
      <header className="ops-audit-record-header">
        <h3 id={titleId}>{auditAction(entry.action)}</h3>
        <time dateTime={validDate ? entry.created_at : undefined}>{recorded}</time>
      </header>
      <dl className="ops-audit-meta">
        <div>
          <dt>Target type</dt>
          <dd>{auditTarget(entry.target_type)}</dd>
        </div>
        <div>
          <dt>Target ID</dt>
          <dd>
            {entry.target_id === null ? (
              <span className="ops-audit-empty">Not set</span>
            ) : (
              <div className="ops-audit-id">
                <code>{entry.target_id === "" ? "Empty text" : entry.target_id}</code>
                {entry.target_id && (
                  <button
                    type="button"
                    onClick={copyId}
                    disabled={!ready}
                    aria-label="Copy target ID"
                  >
                    {copyFeedback === "ID copied" ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Copy size={15} aria-hidden="true" />
                    )}
                    <span>Copy</span>
                  </button>
                )}
              </div>
            )}
            {copyFeedback && (
              <span className="ops-audit-copy-feedback" role="status">
                {copyFeedback}
              </span>
            )}
          </dd>
        </div>
      </dl>
      {hasDetails ? (
        <details className="ops-audit-details">
          <summary>View details</summary>
          <div className="ops-audit-details-content">
            <DetailValue value={details.value} />
            <details className="ops-audit-source">
              <summary>View data format</summary>
              <p>Field names and values, with confidential fields excluded.</p>
              <pre tabIndex={0} aria-label="Activity detail data">
                {JSON.stringify(details.value, null, 2)}
              </pre>
            </details>
          </div>
        </details>
      ) : (
        <p className="ops-audit-empty">
          {entry.details === null
            ? "Details not set"
            : entry.details === undefined
              ? "Details not present"
              : "No additional details"}
        </p>
      )}
      {details.hasHiddenFields && (
        <p className="ops-audit-confidential">Confidential fields are hidden.</p>
      )}
    </article>
  );
}
