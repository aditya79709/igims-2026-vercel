# CEREBREXIA readiness implementation — 6 September 2026

Status: published to Vercel on 6 September 2026 after explicit user approval.
The two additive database migrations were applied before the matching app release.
Account plans were not changed. This is not sign-off for 5,000–8,000 participants
or concurrent visitors; the outstanding acceptance gates below still apply.

## Delivered in this release

- Complete-dataset admin totals, server-side registration search and pagination;
  complete filtered registration CSV export with a stable cursor and spreadsheet
  formula protection. An 8,000-row synthetic database test proves no records are
  lost at the previous 1,000-row limit.
- Paginated sponsor, notification and audit history. Sponsor export is explicitly
  labelled “this page”; registration export covers all matching records.
- Debounced admin filters, stale-response protection, visible loading/error/retry
  states and bounded private reporting queries. Configuration checks no longer
  imply a successful live provider test merely because variables exist.
- Bounded optional announcement reads with a short, public-only in-process cache.
  A slow optional message should not keep the whole page waiting indefinitely.
- First-visit homepage entrance retained, without replaying on every return to
  Home in the same tab. Original avatar media, resolution and animations remain.
- More readable navigation, event search and registration labels; higher-contrast
  Google sign-in button. No product prices, event content or payment checks changed.
- Corrected the local production-preview command to use Nitro's actual Vercel
  output. The previous Vite preview command looked for a nonexistent server file.
- Two simultaneous sends per worker invocation, stable retry snapshots, checked
  database writes and an authenticated worker that reports missing configuration
  as an error. This per-invocation bound is not a global provider rate limiter.
- Signed Resend receipt ingestion; duplicate and out-of-order event protection;
  reconciliation when the provider calls back before its message ID is saved.
  Admin can filter delivered, delayed, bounced, suppressed and complaint states.
- A durable first-attempt timestamp and conservative manual-review hold before
  Resend's 24-hour idempotency retention expires. Legacy pending/failed snapshots
  with no timestamp also need review. No duplicate-free forever guarantee is made
  across an external email provider and a database transaction.

## Production release record

- Deployment: `dpl_54Ejko7oiy7CcbsRq7bL5DVYkh6x`, Vercel status Ready.
- Domain: `https://www.cognitoresources.in.net/`, promoted after staged checks.
- Post-promotion evidence: 16 live read-only browser checks passed at 390, 820
  and 1440 CSS pixels. Home, Events, Register, Profile and unauthenticated admin
  loaded without captured JavaScript/asset errors or horizontal overflow. Phone
  search/reset, five help links, menu readability, brand-to-Home and worker access
  denial passed. Four other public routes returned HTTP 200. An initial Profile
  navigation exceeded the 12-second test timeout; a direct recheck and the complete
  repeat suite passed. This does not establish uniformly low latency or 120 Hz
  performance. No customer forms, payments or emails were submitted.
- Production migrations, applied together in a checked transaction:
  `20260905010000_admin_complete_records.sql` and
  `20260906033347_email_delivery_receipts.sql`. No historical migrations were
  blindly replayed. Database transport used verified TLS with the Supabase CA.
- Checked reporting RPC execution as service role, denied execution for anonymous
  and authenticated delegate roles, and forced RLS. Existing registration counts
  and reviewed notification states were unchanged by the migration.
- A protected, scoped pre-migration backup covers the affected outbox records and
  schema metadata. This is **not** a full database backup or completed restore drill.
- Added `.vercelignore` after a dry-run upload audit to exclude private local
  configuration, build output, dependencies and test artifacts. Final dry-run
  upload manifest contained none of the checked private-file patterns.
- Set deterministic `npm ci` installation and repaired missing optional native
  dependency lock entries using Node 24/npm 12; Linux clean-install dry-run and
  the actual Vercel build passed. The first failed build was never promoted.
- New Resend delivery/bounce receipt tracking is **not yet configured**:
  `RESEND_WEBHOOK_SECRET` is absent. The handler fails closed; existing email
  sending credentials and payment settings were not changed. Configure the
  provider endpoint and its signing secret before expecting delivered/bounced
  statuses. Provider acceptance must not be described as inbox delivery.

## Outstanding acceptance and future release procedure

These are handover gates, not claims that staging, a restore drill, or provider
acceptance was completed during this deployment. Keep app/schema versions aligned.

1. Establish an organisation-owned isolated Supabase staging project and a
   protected staging app. Do not point browser test writes at the live database.
2. Reconcile existing migration history; take a backup and demonstrate restoring
   it in isolation. Never blindly replay all historical migrations into production.
3. The production release applied these migrations; apply them in staging too:
   - `20260905010000_admin_complete_records.sql`
   - `20260906033347_email_delivery_receipts.sql`
4. Verify grants and RLS after application, rerun Supabase security/performance
   advisors and regenerate database types. Receipt storage and private reporting
   RPCs must remain inaccessible to anonymous users and delegate accounts.
5. Configure the staging app with staging-only credentials. Add a Resend endpoint
   at its HTTPS `/api/email-webhook`, subscribe to the seven events documented in
   the README, and save its signing secret as server-only `RESEND_WEBHOOK_SECRET`.
   This is not the Resend API key. Do not paste keys into chat or frontend files.
6. Test signed delivery/bounce events and duplicate delivery using synthetic
   records and approved test inboxes. Missing signing configuration returns 503;
   invalid signatures return 401; failed persistence returns 503 so Resend retries.
7. Obtain visual, payment, privacy and committee acceptance for handover. For future
   releases, apply reviewed migrations first, then the matching app deployment and
   webhook setup. Smoke-test immediately; keep a known-good app rollback available.

## Verification evidence

Latest local result: **98 tests passed**, TypeScript passed, production build passed,
lint had **0 errors / 6 existing warnings**, and the production dependency audit
found **0 known vulnerabilities**. The browser suite passed **27 checks in development
and 27 against the local production build**. These are the scoped checks below,
not a claim that every live integration or device has been certified.

- `npm test`: unit/contract tests plus isolated PGlite PostgreSQL integration tests
  with 8,000 synthetic registrations, 1,001 sponsors and paginated delivery/audit
  records. SQL tests cover full export, stable tied-date pagination, private grants,
  signed receipts, replay rejection, late receipts and unchanged payment/pass state.
- `npx tsc --noEmit`, `npm run lint`, `npm run build`: required release gates. The
  six pre-existing Fast Refresh lint warnings are development-only and tracked;
  do not describe lint as warning-free.
- `npm run test:browser`: local-only Playwright checks at 360, 390, 820, 1280 and
  1440 CSS pixels; all nine main routes on phone, Home/Events/Register at the other
  sizes, menu and Schedule badge bounds, brand-to-Home, event filters/search/reset,
  five help links, admin preview navigation, private-worker denial, reduced motion.
  Evidence is saved under ignored `artifacts/readiness/`. No messages or real
  registrations are submitted by this suite.
  To test the production build locally, run `npm run preview -- --host 127.0.0.1 --port 8084`,
  then `READINESS_MODE=build READINESS_BASE_URL=http://127.0.0.1:8084 npm run test:browser`.
  Build-mode checks also verify that the admin preview query cannot expose the
  development dashboard in production; evidence is stored in `artifacts/readiness/built/`.
- Production read-only checks found RLS enabled and forced on the reviewed
  registration/profile/coupon/outbox/sponsor/audit/security tables. Private-table
  “RLS enabled without policy” INFO notices are not a reason to open public access.
  Supabase also reported leaked-password protection disabled; review and enable
  the supported protection in the organisation's Auth configuration.

Browser layout checks do not prove all protected workflows or physical-phone
120 Hz smoothness. PGlite is real isolated Postgres execution, not an 8,000-user
concurrent production load test. No live payment, refund, Google login, production
email or customer mutation was performed by the browser tests. The production
release checked private reporting SQL directly as service role, not an interactive
staff session. Full authenticated admin workflows still require staff acceptance.

## Mandatory acceptance before organisation handover

| Area | Remaining gate |
| --- | --- |
| Registration | Approved test Google accounts; verified phone/edit; multiple participant passes under one account; event-only/pass-only/combined; quantity and totals; Profile ownership on another device. |
| Coupons and payment | Fixed, percentage and 100% expiry/capacity tests against a staging DB; concurrent final redemptions; abandoned locked order; Razorpay test success/failure/cancel/duplicate/out-of-order webhook; refund invalidates QR; zero-value path never creates a paid Razorpay transaction. |
| Email | Real approved test inboxes; user and organiser receipts; temporary outage recovery; resend retains Delegate ID/QR; expired uncertain attempts reviewed in Resend; no retry of bounced addresses without review. |
| Delivery capacity | Daily cron/25-job recovery is inadequate. Approve frequent authenticated scheduling or durable worker, global provider-aware rate control and alerts. Verify Resend sending quota for at least two initial jobs per registration plus retries/resends. |
| Security | Named staff accounts and MFA, owner/finance/support/check-in roles, individual audit attribution. Committee must provide the staff list and permissions before provisioning. Coordinate rotation of previously shared credentials; never rotate coupon HMAC keys casually. |
| Entry operations | Authorised check-in with day/event entitlements, duplicate scan handling, scan audit and offline procedure. Existing validity lookup is not a complete attendance system. |
| Capacity | Decide expected simultaneous browsing/checkout bursts, then run authorised staging load tests with measured DB latency, errors, queue age and provider limits. Total attendees and concurrent sessions are different capacity targets. |
| UI/performance | Physical Android Chrome and iOS Safari, tablet/laptop, slow-network poster/video loading, avatar circle clipping, back navigation, zoom/keyboard accessibility and real-user vitals. Preserve 1080p base quality; evaluate media compression visually before replacing it. |
| Ownership | Private organisation-owned Git repo, release tags, staging secrets, account owners and recovery access for domain/Vercel/Supabase/Google/Cloudflare/Razorpay/Resend; backups and restore drill; billing/renewal contacts. |
| Monitoring | Real error/uptime reporting, auth failures, payment reconciliation and oldest pending email age. Environment-variable presence is not provider health. |

Vercel was on Hobby in the read-only audit. Paid ticketing and more frequent cron
need the appropriate hosting plan. Upgrading Vercel alone does not address database,
email quotas, recovery or frontend loading. No subscription has been purchased.

## Recovery notes

The local source was backed up before implementation outside the web repository.
That archive contains private configuration and must not be uploaded or shared.
For a release rollback, restore the prior known-good app deployment; additive
reporting/receipt schema can remain while investigating. Do not drop receipt or
payment tables, reset customer data, or rewrite payment status to fix an email.
Once the new retry safety hold is in use, avoid re-enabling old senders that lack
it; keep sending paused or backport the hold while resolving a rollback.

Email receipt logs contain event IDs, provider message IDs and timestamps, not
email bodies or QR tokens. Agree retention and deletion procedures with the
organisation; receipts are private operational metadata. Existing notification
snapshots do contain email content and require strict access and retention.

## Primary references

- [Resend signature verification](https://resend.com/docs/webhooks/verify-webhooks-requests)
- [Resend delivered event semantics](https://resend.com/docs/webhooks/emails/delivered)
- [Resend idempotency retention](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- [Vercel Hobby eligibility](https://vercel.com/docs/plans/hobby)
- [Core Web Vitals targets](https://web.dev/articles/vitals)
- [Supabase password protection](https://supabase.com/docs/guides/auth/password-security)
