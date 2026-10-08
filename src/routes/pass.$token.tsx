import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, ShieldX, RefreshCw } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { StaffPassVerification } from "@/components/auth/StaffPassVerification";
import { getDelegatePass } from "@/lib/pass.functions";
import "@/components/auth/pass-verification.css";

export const Route = createFileRoute("/pass/$token")({
  head: () => ({
    meta: [
      { title: "Verify Delegate Pass | CEREBREXIA" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  staleTime: 0,
  preload: false,
  loader: ({ params }) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.token)
      ? getDelegatePass({ data: { token: params.token } })
      : { state: "invalid" as const },
  component: DelegatePassPage,
});

function DelegatePassPage() {
  const result = Route.useLoaderData();
  const { token } = Route.useParams();
  const active = result.state === "active";
  const demo = result.state === "demo";
  const pass = "pass" in result ? result.pass : null;
  return (
    <PageShell
      eyebrow="CEREBREXIA / PASS VERIFICATION"
      title={
        active
          ? "A story worth showing up for."
          : demo
            ? "Demo pass — do not admit"
            : "Pass not verified"
      }
      description="A QR identifies a registration. Admission depends on its current backend status and the access selected."
    >
      <div className="scan-page">
        <section className="scan-public-panel">
          <div className="scan-verdict" data-valid={active}>
            {active ? <ShieldCheck /> : <ShieldX />}
            <div>
              <span className="scan-eyebrow">REGISTRATION STATUS</span>
              <h2>
                {active
                  ? "Registration confirmed"
                  : result.state === "error"
                    ? "Verification unavailable"
                    : "DO NOT ADMIT"}
              </h2>
              <p>
                {active
                  ? "This page does not grant entry or record attendance. Staff must scan your pass at the gate and compare your identity card."
                  : demo
                    ? "This demonstration QR is not valid for event entry."
                    : "Cancelled, refunded, unpaid or unrecognised passes cannot be used for entry."}
              </p>
            </div>
          </div>
          {pass ? (
            <dl className="scan-details-grid">
              <div>
                <dt>Delegate ID</dt>
                <dd>{pass.delegateId}</dd>
              </div>
              <div>
                <dt>Registration</dt>
                <dd>{pass.registrationType}</dd>
              </div>
              <div>
                <dt>Three-day Delegate Pass</dt>
                <dd>{pass.delegatePassIncluded ? "Included" : "Not included"}</dd>
              </div>
              <div>
                <dt>Admission status</dt>
                <dd>{active ? "Verified active" : "DO NOT ADMIT"}</dd>
              </div>
            </dl>
          ) : null}
          <p className="scan-privacy">
            Names, contact details and individual selections stay private. Authorised staff can
            check them below.
          </p>
          <a className="scan-refresh" href={`/pass/${encodeURIComponent(token)}`}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh current status
          </a>
        </section>
        <StaffPassVerification key={token} token={token} />
      </div>
    </PageShell>
  );
}
