# Check-in Team and scroll navigation — production release

Published on 9 September 2026 at https://www.cognitoresources.in.net/.

- Vercel project: `published-cerebrexia-2026` / `prj_3mOqSnEuzQeAALw2H8H2k37IrBsc`.
- READY deployment: `dpl_D77efUdYXhdnvbevbMC8TiR8Crfq`.
- Exact candidate promoted after verification: https://published-cerebrexia-2026-70e4uek50-kradi7970-5870s-projects.vercel.app.
- Prior production / UI rollback reference: `dpl_5BdwAVvLYWPrseBTsVMcjfh5T2Mj`.
- Custom-domain inspection confirms the new deployment is serving the website.

## Included and safely gated

Individual Check-in Team username/password login at `/staff/scanner`; protected organiser management at `/cerebrexia-ops` → Team & Entry; menu hides on downward scrolling and returns on upward scrolling. Payment providers, subscriptions and existing attendee identities were not changed.

`STAFF_CHECKIN_ENABLED=false` and `STAFF_GROUP_PASSES_ENABLED=false` are explicitly set at both build and runtime. Team creation/assignment is available to authenticated organisers. Actual admission recording and group-member issuance remain disabled pending real team assignments and controlled hosted/physical-camera testing. No shared/default team password, test attendee, admission or notification was created in production.

## Database deployment

Production target: `yjlcqepuhhqxafuykbbz`. Only these missing, locally verified migrations were applied, in one guarded transaction with a short lock timeout, migration-history records, permission assertions and PostgREST schema reload:

1. `20260908132851_participant_admission_checkin.sql`
2. `20260909080000_staff_password_access.sql`
3. `20260909081000_group_member_admissions.sql`

All 16 existing registration records matched their pre-migration contents, excluding the new default roster-version column. Ten new tables have forced RLS; anonymous access and customer writes are denied. Twenty privileged routines are server-only. Hosted read-only team/scan RPCs succeeded with server credentials; the same requests and four private-table requests were rejected with HTTP 401 using the public key. No credential values were logged. This is scoped permission verification, not a claim of a complete new provider security-advisor audit.

Encrypted verified snapshots were retained both before and after migration:

- Before: `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-09T12-19-55-628Z-pU5jiV/`
- After: `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-09T12-23-04-632Z-oHVOBh/`

No subscription, automatic backup schedule or Google Drive upload was activated. Existing recovery copies were not deleted. A local backup is not a dependency for the hosted website to operate.

## Release evidence

- Node 24: 163 tests passed; TypeScript passed; production-format build passed.
- Remote Vercel clean install and build passed; dependency audit reported zero known vulnerabilities. Existing deprecation and large-chunk warnings remain, not build failures.
- 477 upload files inspected; local secrets, backup archives, recovery keys, artifacts and operator backup scripts excluded.
- 74 browser output files checked against local configured secrets, including the private production environment file; no configured server secrets or admission implementation markers found.
- Candidate: 20 page checks plus four scroll/navigation checks at 360/390/820/1440 px; six scanner/Profile access checks at 390/820/1440 px.
- Live domain: 12 page checks plus four scroll-navigation checks at 360/390/820/1440 px; six scanner/Profile access checks at 390/820/1440 px. No captured JavaScript errors or horizontal overflow.
- Private scanner headers, camera policy, anonymous camera denial and production ticket-preview denial verified. No real sign-in, payment, email resend or customer mutation was submitted by browser smoke checks.
- Evidence: `artifacts/pass-redesign/checkin-candidate-pages.json`, `checkin-candidate-access.json`, `checkin-live-pages.json`, `checkin-live-access.json`.

Remaining activation steps are in [the setup guide](staff-checkin-setup-2026-09-09.md). Physical phones, real camera scanning, an authorised test pass, and production latency under load are not proven by viewport tests. Do not enable entry simply because deployment succeeded. UI rollback should retain the additive database schema and all subsequent records; do not restore an old database over current transactions.
