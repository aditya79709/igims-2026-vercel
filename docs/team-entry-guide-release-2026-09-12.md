# Team & Entry guide — production release

## Deployment

- Main URL: https://www.cognitoresources.in.net
- Target: production; status: READY, verified after promotion on 12 September 2026.
- Deployment: `dpl_HN87DB3GedVbHawqutrvev9bV91p`.
- Candidate: https://published-cerebrexia-2026-bq52t4z5s-kradi7970-5870s-projects.vercel.app
- Framework: TanStack Start / Vercel Nitro, Node.js 24.
- Vercel build duration: 25 seconds. Commit: not available; this folder is not a Git checkout.
- Previous production rollback target: `dpl_E7EcUdmPWMokYFC2PezqCjUvWnsz`.

## What changed

- Released the previously checked Team & Entry redesign: separate Team logins, Entry history and Group review; compact account rows; Manage expansion; create-login dialog; explicit checkpoint-access confirmation.
- Scanner users choose and confirm one assigned checkpoint, which remains selected for subsequent visitors. Only that day/event is redeemed. Day labels and accepted/repeated results identify the current checkpoint. Server permission and duplicate-entry checks are unchanged.
- Added Entry guide in Admin > Team & Entry and the team scanner footer. It opens a responsive, keyboard-accessible in-page reader with Open PDF and Download PDF.
- Four-page manual explains every account/assignment field, scope choices, all-events access, one QR across independent days/events, scan outcomes, group limitations, history and handover.
- Local demo names remain explicitly labelled as preview examples. Production preview query parameters do not bypass admin authentication or expose fixture accounts.
- Fixed long-link wrapping in the mobile guide; its button waits for hydration before becoming clickable.
- Public PDF is generated from the same content source as the reader. It contains no real account credentials, participant details or QR tokens.

## Preserved settings and boundaries

- `STAFF_CHECKIN_ENABLED=true`
- `STAFF_CHECKIN_TEST_MODE=false`
- `STAFF_GROUP_PASSES_ENABLED=false` (no new individual group-pass issuance enabled)
- No changes to payment settings, database schema, actual team assignments or passwords.
- Production team mutations remain restricted to the canonical website origin. Candidate-domain sign-in was correctly rejected; the full authenticated check was performed on the main domain after promotion.
- This release adds no check-out/re-entry or automatic festival-date selection policy.

## Verification

- 28 focused tests passed: real migrated local SQL checks for independent entitlements, repeat rejection, wrong event/gate, revoked/refunded passes, sessions, RLS, bulk assignment and endpoint boundaries.
- TypeScript, targeted ESLint and production-format build passed. 76 browser bundles checked for configured server-secret values and admission implementation; none found.
- PDF rendered and all four pages visually inspected. No clipping/overflow/extra pages. 11,030 bytes; SHA-256 `32f45909c8c0745cb006ed15a7f8c7b71d6ad0acd0b898cc329c6ea9591761d9`.
- Local reader checked on admin and scanner at 360/390/820/1440px: opening all sections, download, close, focus restoration and no horizontal overflow. Candidate and live scanner repeated these checks.
- Live PDF returns 200 application/pdf and its hash matches the visually verified file.
- Live legacy `/staff/scanner` returns 308 to `/team/scanner`, preserving query parameters. Scanner and admin return private/no-store responses.
- 13 hosted checks passed on the main domain using existing synthetic fixtures in repeat-only mode: team login, secure session, simulated camera to QR decoder to hosted database, participant match, repeat rejection, wrong event, shared group rejection, previously issued individual test-member identities, unauthenticated/wrong-gate rejection, four viewport sizes and logout. No new attendee admissions, charges or emails were created. The phone-test checkpoint was not scanned.
- No browser runtime errors reported. Vercel error-level log query for this deployment over the final 15-minute window returned zero records.

Physical phone camera/focus conditions and live payment flows were not retested. New group issuance remains disabled. No ongoing monitoring or new drains were configured; drain status was not audited. A clean bounded log query is not a guarantee of zero future errors.

## Locations

- Admin: https://www.cognitoresources.in.net/cerebrexia-ops → Team & Entry → Entry guide.
- Team scanner: https://www.cognitoresources.in.net/team/scanner → Entry guide.
- PDF: https://www.cognitoresources.in.net/guides/cerebrexia-team-entry-guide.pdf
- Guide source: `src/data/teamEntryGuide.json`.
- Reader: `src/components/team/EntryGuide.tsx`, `entry-guide.css`.
- Generator: `scripts/build-team-guide.py`; public artifact: `public/guides/cerebrexia-team-entry-guide.pdf`.
- Evidence: `/tmp/cerebrexia-team-guide-live-check.log`, `/tmp/cerebrexia-team-guide-live-browser.log`, `/tmp/cerebrexia-guide-tests.log`, `/tmp/cerebrexia-team-guide-errors.jsonl`.

Documentation was updated after promotion; no extra deployment is needed for this local release record.
