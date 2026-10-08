# Team access: production release, 10 September 2026

## Published

- Main site: https://www.cognitoresources.in.net/
- Vercel deployment: `dpl_FrhQZtTTPZ9A5jhPVzSx3rLZSyxw` (READY).
- Build URL: https://published-cerebrexia-2026-17km8fjar-kradi7970-5870s-projects.vercel.app
- Production build completed in 27 seconds; Node.js 24, TanStack Start.
- Supabase project: `yjlcqepuhhqxafuykbbz` (`supabase-charcoal-house`).
- Applied migration: `20260910173445_staff_bulk_gate_assignments.sql`; local filename matches the version Supabase assigned.
- Existing local repository is not a Git checkout; no commit SHA is available.

## What changed

Previously, permissions could only be granted one item at a time. The 30-assignment cap could not accommodate all 65 published events plus the three festival days.

The Allowed event/day dropdown now offers All 3 festival days, All published events, and All days & events, alongside individual choices. The admin reviews the scope and gate before confirming. All 68 current permissions for one gate can be granted together; existing permissions are preserved and repeated grants do not duplicate them. Long permission lists can be expanded/collapsed and individual permissions removed.

The server, not the browser, expands the current catalogue. The database writes all grants and their audit entry atomically, with a bounded 200 event/gate assignments per account. Inactive accounts and invalid requests are rejected. A grant provides scanner access only, never admin access or additional attendee entitlements. New events added later require another reviewed grant.

## Where to use it

1. Open https://www.cognitoresources.in.net/cerebrexia-ops and sign in normally.
2. Team & Entry → Team Logins → choose the coordinator's account.
3. Allowed event/day → All days & events (or the narrower option needed).
4. Enter the gate, such as Main Gate → Review access → Confirm access.
5. Ask the coordinator to refresh their scanner session.

Once production entry is activated, the coordinator signs in at https://www.cognitoresources.in.net/staff/scanner with their individual team login, selects the particular day/event and gate they are checking, and scans the attendee's My Pass QR. The backend checks the registration status, purchased entitlement and previous entry. A repeat scan for the same entitlement is rejected; the operator should also compare the participant's identity card. “All access” does not admit a participant to events they did not purchase.

## Verification

- 13 focused local tests passed: passwords, migration lifecycle, full catalogue grants, idempotence, rollback on invalid input, limits, audit, inactive accounts, unauthorized roles, endpoint validation, cookies and rollout controls.
- TypeScript, production build and client/server boundary check passed.
- Admin preview tested at phone 390px, tablet 820px and laptop 1440px widths without horizontal overflow; confirmation and preview-only save protection exercised.
- Hosted database tested under service_role using a temporary transaction: actual 68 grants, repeated IDs preserved, audit records, atomic invalid rejection and inactive-account rejection all passed. All synthetic test changes were rolled back.
- Hosted RPC is security-invoker; anon/customer execution denied, service role allowed.
- Team accounts (2), assignments (6), registrations (18) and profiles (8) unchanged across the migration and rollback-only tests. Existing account passwords/permissions were not changed.
- Candidate home, events, registration, profile, admin and scanner returned HTTP 200 before promotion.
- Main domain resolved to the new READY deployment. Live team login succeeded; recording stayed disabled as configured. Sign-out revoked the test session (0 remaining sessions).
- Live admin route displayed its password form, not private team records; deployed UI bundle contains the new bulk options. An authenticated admin bulk-save was not performed on a real person's account. That mutation was verified in isolated endpoint tests and the hosted rollback-only database test.
- No browser runtime errors observed; Vercel error-level logs returned no entries in the final 15-minute query. This is a point-in-time check, not continuous monitoring.

## Safety and outstanding work

The fresh encrypted database archive was saved and verified at `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-10T17-33-36-595Z-u1BzRn`. Verification checks authenticated decryption, checksums and archive readability; this was not a full restore rehearsal. Recovery keys are stored separately, outside the repository and deployment.

Supabase security advisor results were unchanged before/after: 24 informational “RLS enabled, no policy” findings on intentionally server-only tables, plus one existing warning for [leaked-password protection disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). No policies were opened to silence the informational findings. Password-provider settings were not changed. Review the [server-only RLS guidance](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) when changing database access architecture.

Main build/runtime retain `STAFF_CHECKIN_ENABLED=false`, `STAFF_GROUP_PASSES_ENABLED=false`, and `STAFF_CHECKIN_TEST_MODE=false`. The separate controlled-test deployment was not promoted or changed. General entry recording and group issuance still require the physical-phone test and the organiser's intended gate assignments. No real-attendee entry was consumed, no payment was charged, and no email was sent for this release.

The previous release documented one older confirmation-email failure requiring a verified Google email; this release does not resolve that account issue. Real payment processing, new Google OAuth, actual inbox delivery and sustained 5,000–8,000-user load were not re-tested. Do not represent this focused release as a guarantee that every backend path is fault-free.

## Rollback reference

Previous production deployment: `dpl_ER9zUCk873znCxfBjy4kPd17LGyj`. The migration is backward-compatible with its individual assignment actions. Prefer reverting the application alone if needed; do not delete real assignments or entry history. The previous RPC definition is saved privately in `/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/admin-manage-staff-before-bulk-20260910.sql`. Database rollback requires a separate review, especially after an organiser starts assigning more than 30 permissions.
