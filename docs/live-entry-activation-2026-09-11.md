# Live entry recording — 11 September 2026

The organiser explicitly approved enabling entry recording on the main website. This supersedes the disabled-recording status in earlier release notes. The user reported scanning worked on the controlled deployment; physical-phone focus/lighting was not independently observed by automation.

## Live configuration

- Main scanner: `https://www.cognitoresources.in.net/team/scanner`.
- Production deployment: `dpl_E7EcUdmPWMokYFC2PezqCjUvWnsz` (`published-cerebrexia-2026-emri68ic0-kradi7970-5870s-projects.vercel.app`). Build READY, then promoted; inspecting the main domain resolves to this deployment.
- Persistent production settings and deployment/build overrides: `STAFF_CHECKIN_ENABLED=true`, `STAFF_CHECKIN_TEST_MODE=false`, `STAFF_GROUP_PASSES_ENABLED=false`.
- Persistent values were checked through a temporary private environment pull; the temporary file was removed afterward. No payment/email credentials, subscriptions, accounts, passwords or assignments were changed.
- No database migration was required. Existing team login, current assignment, payment/entitlement, expiry, revocation, rate limiting and atomic duplicate-entry checks still apply. This is not public scanner access.
- New individual group-pass issuance remains disabled. Already-issued individual test member passes were checked for duplicate protection; a shared group QR cannot admit the whole group.

## Verification

- 18 focused route, endpoint, account/session and rollout tests passed.
- 13 checks passed against the actual main domain: team login; secure HttpOnly/Strict session cookie; simulated camera through the real QR decoder and hosted database; correct participant; duplicate single/individual-member rejection; wrong-event rejection without participant disclosure; shared-group rejection; anonymous and unassigned-gate rejection; layouts at 360/390/820/1440px; logout invalidation; no browser runtime errors.
- Production checks used only the existing `checkin-qa-20260910` synthetic fixtures in repeat-only mode. No unused real attendee entitlement or phone-test admission was consumed. Rejection audit records were retained.
- Read-only database verification after the tests: 18 registrations, 8 profiles, 2 team accounts, 72 assignments, zero remaining QA sessions. Accepted test entries remain 3 automated and 2 pre-existing phone entries. Anonymous scanner RPC execution is denied, server execution allowed, and team/scan tables retain forced row-level security.
- Local evidence: `/tmp/cerebrexia-activation-tests.log`, `/tmp/cerebrexia-live-activation-deploy.log`, `/tmp/cerebrexia-live-activation-check.log`. Private fixture evidence remains outside the repository.

## Operation and rollback

Open the main scanner, sign in with an existing individual team login, choose the permitted day/event and gate, and start the camera. Successful first admission is recorded for that specific entitlement; a repeat is rejected. Access and history remain managed in Admin → Team & Entry. Old `/staff/scanner` bookmarks redirect to the team route.

For emergency closure, set the persistent production `STAFF_CHECKIN_ENABLED` to `false` and deploy with that same false override, or promote the previous disabled deployment `dpl_2fE7UY9EekegJTdHQBGkqgYtdWAm` for immediate closure while updating the persistent configuration. Do not promote the older test-mode deployment. Do not delete admissions, audit history or reset pass tokens to close entry. Existing records must survive a rollback.

This scoped activation did not perform real payments, email delivery, Google OAuth, a new group-issuance rollout or a 5–8k-user load test. It is not a guarantee of every unrelated website feature.
