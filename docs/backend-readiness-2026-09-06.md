# Backend verification — 6 September 2026

Release follow-up: see `account-visibility-release-2026-09-06.md` for the later
approved database/deployment work. The audit below records the earlier state.

## Outcome

Local hardening is implemented and tested. This is **not** a claim that every live
payment, Google account, device or provider is certified. No deployment, live
migration, real registration, charge, refund, email send or coupon renewal was
performed in this audit. Production reads were limited to configuration, schema,
permissions, query plans and aggregate operational counts.

Repository: `/Users/aditya/Project/www.cognitoresources.in.net/Vercel published lova`.
Scoped pre-change backup: `/Users/aditya/Project/cerebrexia-backend-audit-hrOxzk`.

## Implemented locally

- Shared 10-second Supabase server request deadline, preserving signed user
  Authorization and opaque-key handling. Covers stalled response headers/bodies.
  Normalizes deadline aborts so PostgREST does not repeat timed-out reads. Does
  not retry writes: a timeout cannot prove whether a database write committed.
- Runtime validation of signed Razorpay webhook envelopes before ledger/provider
  processing. Null, non-string event names and malformed payment/refund identifiers
  now produce a controlled 400 instead of an accidental exception. Signature and
  server-to-server payment verification remain mandatory.
- Admin diagnostics name missing configuration **keys, never values**. Email
  sending and delivery receipts are separate checks. Presence does not falsely
  claim end-to-end delivery; the daily fallback worker is clearly labelled.
- A focused mobile correction keeps the phone input and Confirm/Edit control
  clear of the fixed checkout bar when focusing it. No pricing, auth, pass or
  payment behavior changed.
- Added `20260906164300_backend_coupon_owner_index.sql`: a covering `user_id`
  index for coupon redemption/account lookups. It is tested locally and **not
  applied to the live database**. No existing indexes or records were removed.
- Updated three stale UI source-contract tests to the current labels and
  skippable registration welcome. Added actual database and transport tests.

## Verification

- 121 automated checks: passing. Includes actual ephemeral Postgres execution of
  all 27 source migrations, including the new index. PGlite substitutes synthetic
  auth identities; only the unavailable pgcrypto extension loader is omitted
  (the project uses core `gen_random_uuid`, not extension-specific functions).
- Database lifecycle: 100% confirmation, stable Delegate ID/QR, duplicate intents,
  exactly two original outbox jobs, discount rounding/caps, expired/disabled/future
  coupons, usage limits, immutable existing Razorpay orders, unconfirmed/failed
  checkout, email retry claiming, resend cooldowns, refunds and browser denial.
- Sponsorship: consent validation, idempotent submission, rate limits and privacy.
- Admin: private pagination/search/export with 8,000 synthetic registrations;
  sponsor/delivery/audit pagination; login throttles; password hashing; recovery
  source contracts; notification receipt ordering and deduplication.
- Real local HTTP transport: stalled headers/body, caller cancellation, preserved
  auth headers, no automatic retry of uncertain writes or timed-out SDK reads.
- 30 development browser checks over 360/390/820/1280/1440px. Includes actual
  phone Confirm/Edit hit-target checks, event search, help links, menu, reduced
  motion and private worker rejection. Synthetic registration preview never
  submits a live registration. Evidence: `artifacts/readiness/`.
- Production-build browser suite: 27 checks; evidence:
  `artifacts/readiness/built/`. Production preview cannot enable the mock admin.
  The local preview has public Supabase configuration, not live service-role
  credentials: these are UI/access-denial checks, not live backend transactions.
- TypeScript, production build: passing. ESLint: no errors, six existing
  React Fast Refresh development warnings in shared UI files.
- npm audit: no reported vulnerabilities, including development dependencies.
  This is a point-in-time dependency scan, not a comprehensive penetration test.
- Live unauthenticated probes: worker 401, Razorpay webhook 401, email webhook
  503 (unconfigured), retired `/ADMIN` and `/MAGIC` paths 404. Private no-store,
  frame denial and nosniff headers observed. No successful provider event sent.

## Live findings requiring follow-through

1. **Current free coupon expired.** The sole unarchived enabled 100% coupon ended
   on **2 September 2026, 14:47 IST**. Rejecting it now is correct. If a new free
   offer is desired, an organiser must deliberately create/update a valid
   short-lived schedule and capacity; this audit did not extend the offer.
2. **Delivery receipts are not configured.** Production has Resend sending keys,
   sender and admin recipients, but lacks `RESEND_WEBHOOK_SECRET`. Configure a
   Resend webhook for `https://www.cognitoresources.in.net/api/email-webhook`
   using the event types supported by `src/lib/email-webhook.ts`, store its
   signing secret server-side, then deploy and verify a controlled delivery.
   Eight outbox records are `sent`; no pending/failed records were present, and
   no provider receipt rows exist. Accepted-by-provider is not inbox delivery.
3. **One legacy confirmation needs review.** A paid, no-payment-required record
   from 2 August has no linked Google account, coupon or original notification
   jobs. Do not automatically email or attach it to an account; verify its
   provenance and ownership with the organiser first.
4. **High-volume retry capacity is not ready.** The current Vercel team is Hobby;
   the retry cron runs daily and claims at most 25 jobs per invocation. Normal
   confirmation attempts inline delivery; an outage backlog needs a frequent
   authenticated scheduler/queue and global provider-rate coordination. The
   existing per-invocation concurrency limit is not an account-wide rate limit.
   [Current Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).
5. **Security advisor follow-up.** All 17 public tables have forced RLS; browser
   roles have no access except owner-scoped profile reads. No security-definer
   public functions are executable by browser roles. The 15 informational
   no-policy notices are intentional server-only denial, not a reason to add
   permissive policies. Supabase warns that leaked-password protection is off;
   review whether password sign-in should be disabled for this Google-only app,
   or enable that protection if password sign-in is used. This Supabase setting
   does not protect the separate organiser password system.
   [Advisor guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
6. **Performance advisor follow-up.** The missing coupon owner index is prepared
   locally. Keep existing indexes until representative query measurements;
   unused-index notices alone are not sufficient grounds to remove them. One
   redundant created-date index exists. The RLS init-plan warnings were checked
   against actual policy SQL: calls already use SELECT wrappers, and a read-only
   profile EXPLAIN shows InitPlans and the primary-key index. Do not weaken RLS
   to silence a heuristic warning.
   [Index guidance](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys),
   [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).
7. **Isolate staging before real integration/load tests.** Current Vercel preview
   configuration shares production database integration variables. Use a separate
   staging database, provider test mode, controlled Google accounts and test
   inboxes. Verify successful/failed/cancelled/refunded payments, real duplicate
   webhooks, inbox delivery, recovery OTP and owner-specific Profile passes.
   The 8,000-row report test is not an 8,000-concurrent-customer load test.
8. **Organisation handover controls remain.** Rotate secrets previously shared
   in chat privately, provision named staff permissions/MFA as appropriate,
   validate backups with a restore drill and plan on-site QR check-in controls.
   No secrets or paid plans were rotated/upgraded silently.

## Release procedure

1. Review the outstanding business/provider decisions above. Do not renew an
   expired coupon or resend a legacy record by assumption.
2. Apply the new index migration through the normal approved database release;
   re-run Supabase advisors. It uses short lock/statement limits and changes no
   data, permissions or pricing.
3. Run `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
4. For the built local site use **`npm run preview`**, not `vite preview` (the
   latter looks for TanStack's default server path, not Nitro's Vercel output).
   Run `READINESS_BASE_URL=http://127.0.0.1:PORT READINESS_MODE=build npm run test:browser`.
5. Deploy only after approval, with existing server-only production settings.
   Complete controlled provider checks and verify queue receipts before treating
   the full system as production-ready for the organisation.
