# Pass presentation and gated scanner release — 9 September 2026

Production: https://www.cognitoresources.in.net/

Existing Vercel project: `published-cerebrexia-2026` (`prj_3mOqSnEuzQeAALw2H8H2k37IrBsc`).

Published deployment: `dpl_5BdwAVvLYWPrseBTsVMcjfh5T2Mj`, READY.

Deployment URL: https://published-cerebrexia-2026-7m1zbl0tj-kradi7970-5870s-projects.vercel.app

Previous live / rollback reference: `dpl_8zvcJgpbrLcSrM1iXS25HdYf4gkJ`.

## Included and deliberately inactive

- My Pass visual improvements, avatar ring removal, clearer QR view and download/share controls.
- Shared one-page PDF layout for new downloads and newly generated email attachments. Existing emailed files are not retroactively replaced.
- Canonical public QR URLs in Profile, PDF and email; existing Delegate IDs and pass tokens retained.
- `/staff/scanner` with Google sign-in and private security headers. **No live admission recording.** This deployment explicitly sets `STAFF_CHECKIN_ENABLED=false` in build/runtime overrides; no project-wide variable or provider setting was changed.
- Disabled scanner access now returns a controlled closed state before calling its new database RPC. This allows the page to ship without querying nonexistent admission tables. Authentication remains required; tests cover zero admission RPC calls while disabled.
- The new admission migration remains unapplied. No new staff assignments, entitlement writes or customer record changes were performed.
- The opt-in glass navbar remains development-only, and production demo ticket previews remain unavailable. Existing site navigation/theme remain unchanged.

See [the local review and release gates](pass-checkin-local-review-2026-09-08.md) for unresolved group identity/legacy event mapping, staff setup, physical camera testing, provisional entry expiry and PDF international-script limitations. This release does not declare the gate system ready for event admission.

## Release checks

- TypeScript and all 148 tests passed using Node 24, matching the production major version.
- Local production build and clean Vercel production build passed.
- Application changes and the new smoke script passed targeted lint. The previously documented unrelated artifact formatting errors and Fast Refresh warnings were not changed.
- Final upload audit: 452 files; no checked local credential, environment, dependency, output or test-artifact paths uploaded.
- 72 browser output files checked: no locally configured server-secret values or admission database implementation present. Values were not logged.
- Candidate: 15 read-only page/navigation checks and 6 scanner/Profile access checks passed at 390, 820 and 1440px.
- Promoted that exact candidate; domain inspection confirmed the custom domain resolves to the published deployment above.
- Live custom domain: all 21 checks repeated successfully, with no captured JavaScript page errors or horizontal overflow. Scanner camera permission is scoped to its document, private headers are present, anonymous camera controls are absent, and the development ticket-preview query does not grant a pass.
- Evidence: `artifacts/pass-redesign/release-candidate-pages.json`, `release-candidate-access.json`, `release-live-pages.json`, `release-live-access.json`.
- No real checkout, payment, refund, email resend, Google login or customer mutation was performed. These read-only release checks do not establish real inbox delivery, physical camera performance or a 120Hz guarantee.

## Clean-install repair

The first candidate (`dpl_8pMPPL7YRbVyr8VKjvmfgbJKGdnD`) failed before promotion because Linux `npm ci` found missing optional `@emnapi/core`/`runtime` lock entries. The live domain remained on the previous deployment.

Reconciled the lockfile with Node 24/npm 12 and verified a Linux/x64 clean-install dry run. The lockfile changes add the required native/WASM dependency records and update the existing transitive `js-yaml` from 4.3.1 to 4.3.2 for [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh). No application package range was broadened. The subsequent remote clean install reported zero known vulnerabilities.

Pre-repair lockfile: `/Users/aditya/Project/cerebrexia-pass-checkin-backup-AOQ9t6/package-lock-before-vercel-2026-09-09.json`.

## Later activation and rollback

Do not enable check-in just because this page is now published. Complete the staging migration, roster/mapping decisions, protected staff assignments and physical-device tests described in the local review first. The deployment-level false override must also be deliberately changed in the eventual activation release.

For a UI release rollback, promote the previous deployment above. No database rollback is needed for this release because no production migration was applied. Preserve all existing registration and audit data.
