# Account visibility and backend release — 6 September 2026

## Root cause

Read-only production checks found 8 Auth accounts with sign-in timestamps and
8 completed profiles; only 5 accounts own registrations (12 registration records).
The dashboard listed registrations, not all accounts. Three people with saved
profiles and no booking were invisible there, not missing from the database.

## Changes

- Added a private **Accounts** section at `/cerebrexia-ops`, separate from
  Registrations. It lists existing Auth accounts immediately, even if they have
  no saved profile or booking. No fake profile/registration is inserted.
- Displays name, email verification, account/last-sign-in dates (IST), saved
  college/year/city, latest supplied registration phone, and total/confirmed/
  pending bookings. Unsupplied details are marked **Not provided**.
- Pages of 25 accounts, manual refresh, and explicitly labelled **Search this
  page**. This search is not a global search across every account page.
- Auth Admin API is server-only, behind the existing organiser-session check
  with private/no-store responses. Only allowlisted display fields leave the
  server; no Auth identities, raw metadata, credentials or QR capabilities.
- Bounded private SQL enrichment reads profile/booking data for at most 100
  account IDs. SECURITY INVOKER, no auth-schema grants, no new auth triggers;
  anonymous and ordinary signed-in users cannot execute it.
- Fixed verified Google-email synchronization: use the server writer with the
  authenticated user's ID, not the read-only browser-scoped database connection.
- Includes previous local hardening: bounded Supabase requests, signed webhook
  runtime validation, accurate admin diagnostics and phone Confirm/Edit focus.

## Database release

Applied and verified on the existing project `yjlcqepuhhqxafuykbbz`:

- `20260906171114_backend_coupon_owner_index.sql`
- `20260906171116_admin_account_visibility.sql`

Local filenames were aligned to the migration versions assigned by Supabase.
No registrations, users, coupon schedules, payments or notification records were
created, renewed, deleted or modified. Historical migration-history differences
pre-date this release; do not blindly push unrelated old migrations.

## Verification

- 125 automated tests passed, including actual ephemeral Postgres replay,
  new account enrichment, signed-in-only accounts, private-field exclusion,
  provider failure, pagination and denied public/delegate access.
- TypeScript and production build passed. ESLint has no errors and the same
  six existing React Fast Refresh warnings in shared UI components.
- 30 local development browser checks and 27 production-build browser checks
  passed at 360, 390, 820, 1280 and 1440 CSS pixels. Accounts preview search,
  no-booking display and mobile overflow checks are included.
- Real Auth Admin API and SQL enrichment were exercised against the active
  database using server configuration in memory; only aggregate counts were
  printed: 8 accounts, 8 profiles, 3 without registration. Raw customer data and
  credentials were not written to evidence files.
- Production dry-run: credential paths excluded (408 source files in the final upload). Static
  bundles contained no matches for the checked secret-key/private-key patterns.
- Supabase advisors introduced no new security warnings. Existing leaked-password
  protection warning remains; informational server-only RLS notices remain
  intentional denial. See the previous audit for details and remediation links.

## Still outside this release

The old free coupon remains expired; delivery receipt signing configuration,
high-volume retry scheduling, legacy registration review, password-protection
settings and controlled real payment/email tests remain as previously documented.
No paid plan was upgraded. Sign-in does not mean consent to marketing or a paid
registration, and Google login does not supply a participant phone number.

## Vercel release status

- URL: https://www.cognitoresources.in.net/
- Target: production; status: **READY**, promoted successfully.
- Deployment: `dpl_3G2CSnPuPAFMSBbtPu9w4M656jgR`.
- Deployment URL: https://published-cerebrexia-2026-y73e0ca8c-kradi7970-5870s-projects.vercel.app
- Framework: TanStack Start / Nitro, Node.js 24 on Vercel.
- Vercel build duration: 35 seconds. Remote `npm ci` audit: 0 vulnerabilities.
- Commit: not available; deployed the existing local working directory.
- Production-env candidate was checked before domain promotion. Homepage,
  Events, registration and organiser sign-in responded successfully; the private
  notification worker denied unauthenticated access (401).
- After promotion, actual browser checks passed for Home, Events and Register
  at 390, 820 and 1440px, with visible headings, no horizontal overflow and no
  observed JavaScript page errors. The production mock-admin preview was blocked.
- Domain inspection resolves to the release deployment above.
- Initial deployment error-log scans returned zero error records. This is an
  early smoke check, not continuous monitoring or a high-concurrency load test.
- Monitoring: Vercel runtime logs are available. External drains are not
  configured on the existing Hobby plan; delivery receipt tracking remains a gap.

To see account data: sign in at `/cerebrexia-ops`, choose **Accounts**, then
**Refresh accounts**. Registration records remain in the separate tab. The
browser UI was tested with synthetic accounts; the actual database/Auth Admin
read was verified separately without opening customer details in screenshots.
