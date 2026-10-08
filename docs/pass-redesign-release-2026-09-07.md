# My Pass release — 7 September 2026

## Published

- Website: https://www.cognitoresources.in.net/
- My Pass: https://www.cognitoresources.in.net/profile
- Existing Vercel project: `published-cerebrexia-2026` (`prj_3mOqSnEuzQeAALw2H8H2k37IrBsc`).
- Deployment: `dpl_FwRFvhzvNCYy8VsQkHbFNNNcFAN7`, READY.
- Deployment URL: https://published-cerebrexia-2026-q4ppjohal-kradi7970-5870s-projects.vercel.app
- Production-environment candidate deployed with `--skip-domain`, checked, then promoted. Domain inspection confirmed the exact new deployment after promotion.
- Previous production: `dpl_3G2CSnPuPAFMSBbtPu9w4M656jgR` remains the known previous app deployment.

## Scope

Responsive pass wallet, improved QR presentation, PDF/share controls, server-confirmed completion animation and My Pass handoff, private staff validity/details lookup, and the reviewed avatar-circle containment fix. See the local design report for implementation details.

Existing production environment variables were reused. No payment keys, provider settings, database schema, coupon configuration, customer data or account plan was changed. No live payment, registration, refund or email was submitted during verification. Previously delivered email attachments are not retroactively replaced.

## Release gates

- 132 automated tests passed; TypeScript passed.
- Lint: zero errors, six existing shared-UI Fast Refresh warnings.
- Local production build passed. Vercel's clean install and Node 24 production build passed; its npm audit reported zero known vulnerabilities.
- Upload audit: 423 source files; checked private configuration, credentials, generated output and test artifacts excluded. Static bundle scan found no matches for the checked private-key/secret patterns or the development-only demo token.
- Prior local browser checks: 30 general checks; dedicated pass checks at 320, 390, 820 and 1440px; avatar containment checks for two pass variants across 11 widths from 320 to 2560px.
- Candidate: final complete run passed 19 checks without retries.
- Promoted custom domain: 19 checks passed without retries at 390, 820 and 1440px.
- Both remote runs checked Home, Events, Register, signed-out Profile, protected organiser login and a deliberately nonexistent pass. No captured JavaScript page errors or horizontal overflow occurred in the successful runs.
- Confirmed production serves the square, bounded avatar CSS. Demo pass preview and demo admin dashboard remain unavailable in production. Staff lookup rejects unauthenticated users without displaying personal details; the private notification worker returns 401 without sending anything.

Evidence: `artifacts/pass-redesign/release/candidate-checks.json` and `live-checks.json`.

## Verification limits

Two earlier candidate attempts had browser navigation timeouts on Events and Home. Subsequent targeted Events checks succeeded (three browser loads and three HTTP reads), and the final complete candidate and custom-domain runs passed. No cause was conclusively established; do not present this release as proof that intermittent loading delays cannot occur. The dedicated Chrome DevTools tracing integration was unavailable, so no full performance trace or Core Web Vitals certification was performed.

The signed-in real-customer wallet, actual payment-to-wallet handoff, successful authorised staff scan and receipt in an actual inbox still require an approved end-to-end test. Automated isolated tests and synthetic local preview tests do not substitute for those checks. Native OS sharing and physical-phone frame-rate checks also remain outside this release.

The existing PDF font pipeline's non-Latin limitations, email-delivery receipt configuration and other organisation-handover gates remain as documented previously. This release adds read-only validity lookup, not an attendance/duplicate-entry check-in system.
