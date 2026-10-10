# CEREBREXIA 2026

The official CEREBREXIA website and Delegate Registration portal for IGIMS Patna.

## Development

Use Node.js 24 (the production runtime) and npm. Existing local checks on Node 25
also pass, but release acceptance should use the production runtime.

```sh
npm install
npm run dev
```

Available verification commands:

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
# With a local server running on port 8083:
npm run test:browser
```

## Application stack

- TanStack Start
- React and TypeScript
- Tailwind CSS
- Supabase Auth and Postgres
- Razorpay Standard Checkout
- Cloudflare Turnstile

## Production services

The production app is linked to Vercel project `published-cerebrexia-2026` and
uses `https://www.cognitoresources.in.net`.

### Automatic releases

The source of truth is [aditya79709/igims-2026-vercel](https://github.com/aditya79709/igims-2026-vercel).
Vercel automatically builds pushes to `main` and publishes a successful build
to the existing live domain. This works from any authenticated computer or
editor that pushes to this same repository. A failed build is not published.

```sh
git pull --ff-only origin main
# Edit and verify the intended changes, then stage only those files.
git add <changed-files>
git commit -m "Describe the update"
git push origin main
```

GitHub receives the commit first; Vercel then builds and deploys it. They do not
update at the exact same instant. Other local clones still need to pull the
new commit. Direct Vercel CLI uploads do not write changes back to GitHub, so
use this Git workflow for releases. Keep credentials in private environment
files or Vercel settings, never in a commit. Database records are not moved or
overwritten by this source synchronisation.

The controlled backend is Supabase project `yjlcqepuhhqxafuykbbz`. Authenticated
delegate profiles are stored in `public.profiles`, and Delegate Registrations
are stored in `public.registrations`. Row-level security limits delegates to
their own records. One Google account can hold multiple separately idempotent
registrations, each with its own Delegate ID and secure pass reference.
Organisers can inspect the tables in the
[Supabase Table Editor](https://supabase.com/dashboard/project/yjlcqepuhhqxafuykbbz/editor).

Reconcile migration history and apply pending migrations in an isolated staging
project first. Apply reviewed migrations before the matching production build,
after backup and acceptance checks. See [the release and handover checklist](docs/production-readiness.md).

## Registration products and pricing

`src/config/delegate-registration.ts` is the single source of truth for the
personalised CEREBREXIA 2026 Three-Day Delegate Pass. It is ₹1,199 per delegate
and covers Day 1, Day 2 and Day 3, including Opening Night, Star Night and Pro
Night.

Competition and workshop participation is selected separately in the builder
at ₹199 or ₹299 per participant for each listed event. A participant may choose
the Delegate Pass only, one or more events only, or both together. An empty
selection is rejected. The browser submits only the pass-selection flag and
canonical event IDs; the server derives the product label, looks up the 65-event
catalogue, stores a name/category/fee snapshot, and calculates either `₹1,199`,
the selected event fees, or `₹1,199 + selected event fees` before creating a
Razorpay order. Client-supplied prices, product labels and totals are ignored.

## Google authentication

Google sign-in uses Supabase Auth and requests basic identity information only.

1. In Supabase Authentication → Providers, enable Google and save the Google
   OAuth client ID and secret there. Never place either OAuth secret in frontend
   code or a `VITE_` variable.
2. In Google Cloud, add this authorised redirect URI:
   `https://yjlcqepuhhqxafuykbbz.supabase.co/auth/v1/callback`.
3. In Supabase Authentication → URL Configuration, set
   `https://www.cognitoresources.in.net` as the production site URL and allow
   production return URLs for `/profile` and `/register`. Add localhost only for
   local development.
4. Configure the public browser values in Vercel Preview and Production:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Configure the corresponding server values:
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`

After sign-in, an incomplete profile requires full name, Google email, college
or institution, year of study and city. The Google email remains read-only.
Registration status, Delegate ID and the QR pass are tied to the authenticated
account rather than a browser or device.

## Server-only Supabase and admin configuration

The Vercel Supabase integration may provide the `STORAGE_` names below. The
unprefixed service-role names remain supported fallbacks.

- `STORAGE_SUPABASE_URL`
- `STORAGE_SUPABASE_SECRET_KEY` or `STORAGE_SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_DASHBOARD_PASSWORD` — at least 16 characters
- `ADMIN_SESSION_SECRET` — random value of at least 32 characters
- `REGISTRATION_RATE_LIMIT_SECRET` — random value of at least 32 characters
- `ADMIN_RECOVERY_EMAIL` — private organiser recovery address (server-only)
- `ADMIN_RECOVERY_SECRET` — stable random value of at least 32 characters

Never prefix service-role, admin, payment or OAuth secrets with `VITE_`.

The protected `/cerebrexia-ops` workspace provides searchable delegate and profile data,
gateway-verified payment status, legacy cash-at-entry confirmation, CSV export,
announcements, auditable deletion, notification-delivery monitoring and an admin
action log.

The organiser recovery flow sends an eight-digit, single-use code through the
configured Resend account. Codes expire after 10 minutes, are stored only as a
keyed HMAC, allow no more than five verification attempts and are rate-limited
by keyed account and network fingerprints. A completed reset stores a versioned
scrypt password hash and increments the credential version, invalidating every
earlier organiser session. The recovery address, OTP, reset token and password
never appear in browser code, URLs or audit details.

## Payment confirmation email and admin notification

Verified live payments create one delegate-confirmation job and one admin-alert
job in the server-only `registration_notification_outbox` table. Database
deduplication prevents repeated Razorpay webhooks from creating extra emails.
Temporary failures use exponential retries, and the protected Admin panel can
safely retry a failed delivery. A provider failure never changes a valid paid
registration.

Email is delivered through the Resend HTTP API. Configure these server-only
Vercel variables for Preview and Production:

- `RESEND_API_KEY`
- `RESEND_WEBHOOK_SECRET` — endpoint signing secret, distinct from the sending API key
- `EMAIL_FROM` — use a sender on a domain verified in Resend
- `EMAIL_REPLY_TO` — optional reply-to address
- `SUPPORT_EMAIL` — official delegate support address
- `ADMIN_NOTIFICATION_EMAILS` — comma-separated official organiser addresses
- `PUBLIC_SITE_URL` — `https://www.cognitoresources.in.net`
- `CRON_SECRET` — random value of at least 16 characters

The QR image attached to the email encodes the same random pass URL displayed
on the authenticated Profile page. It contains no name, email, phone number or
predictable Delegate ID. The pass validation endpoint reads current database
state and therefore rejects refunded registrations immediately.

The root `vercel.json` still schedules the retry worker daily (25 jobs per run).
Immediate delivery is also attempted after confirmation and after a manual resend.
Daily automatic recovery is **not sufficient for the planned 5,000–8,000 delegates**.
Before scaled release, approve a more frequent authenticated scheduler or durable
worker and verify provider quotas, concurrent invocations and backlog recovery in
staging. No paid plan or schedule has been changed by the local readiness work.

The private worker limits each invocation to two simultaneous sends. Retries
preserve the original payload and idempotency key. Because Resend retains those
keys for 24 hours, attempts with uncertain outcomes are held for manual review
after 23 hours. Legacy snapshots without a first-attempt timestamp are also held
instead of risking an automatic duplicate. Review Resend records before an
intentional, rate-limited Profile resend; never change payment state to resend.

The new `POST /api/email-webhook` verifies the exact raw body and Svix signature
before recording delivery events. Subscribe to `email.sent`, `email.delivered`,
`email.delivery_delayed`, `email.failed`, `email.suppressed`, `email.bounced` and
`email.complained` in Resend. Signed receipts are deduplicated and reconcile even
if they arrive before the sender commits the provider message ID. Admin labels
distinguish provider acceptance from delivery to a recipient mail server; neither
proves inbox placement or reading. Old messages are not retrospectively marked
delivered. This endpoint never sends an email or changes a registration.

No automatic WhatsApp notification is sent because this repository has no
official WhatsApp Business provider integration. Do not add unofficial browser
automation or hard-coded personal numbers.

## Temporary zero-value demo registration

The organiser-only demo path exists so an approved Google account can test the
complete pass, Profile, QR, email and Admin-notification journey without
creating a Razorpay order. It is disabled by default and requires all three
server-only variables:

- `DEMO_COUPON_ENABLED=true`
- `DEMO_ZERO_COUPON_CODE` — temporary code shared out of band
- `DEMO_TEST_EMAILS` — exact, comma-separated verified Google-email allowlist

Never prefix these variables with `VITE_`. Invalid attempts receive one generic
response and are persistently throttled using HMAC account and network
fingerprints; submitted codes and email addresses are not stored in the attempt
ledger or registration row. A successful demo stores the non-secret marker
`ORGANISER_DEMO`, `test_paid` + `payment_method=not_required`, zero amount due
and a full discount, and uses notification source `demo_coupon`. Its pass
remains clearly marked `DEMO PASS — NOT VALID FOR ENTRY` and is never an active
admission pass.

Turn the feature off by setting `DEMO_COUPON_ENABLED=false` (or removing the
three variables). Existing demo records remain auditable until an organiser
deletes them from the protected Admin panel; disabling the coupon creates no new
demo registrations.

## Managed production coupons

Production coupons are created only from the authenticated Admin panel. Add a
server-only `COUPON_HASH_SECRET` containing at least 32 random characters and
keep it stable across Preview and Production deployments. The server normalizes
codes and stores only a keyed SHA-256 HMAC plus a short display hint; usable
coupon codes are never returned by the coupon list API, written to registrations
or included in audit entries. Rotating this secret makes every existing code
unusable, so treat it as durable payment configuration.

The protected workflow supports fixed-INR and percentage discounts, an optional
percentage cap, minimum subtotal, start/end schedule, global usage limit and
per-account limit. Percentage calculations round down to the nearest rupee.
Coupons from 1–99% always leave at least ₹1 payable. A 100% coupon is treated as
a real complimentary registration, cannot have a discount cap and must expire
within 31 days. No active production coupon is seeded by a migration.

Coupon preview is read-only. Final registration revalidates the same rules and
atomically reserves capacity before creating a Razorpay order. A zero-value
reservation is instead rechecked and confirmed by a service-role-only database
function, so the browser cannot activate a complimentary pass. Linking a paid
order commits its reservation; only a server-verified payment transition
redeems a positive-value coupon.
Repeated payment webhooks reuse the same ledger entry, refunds invalidate the
pass and retain auditable usage history, and deleting an unpaid registration
releases its reservation. Coupons with any ledger history are archived instead
of hard-deleted. The separate allowlisted organiser demo remains non-admission
test data and never creates a managed-coupon redemption.

## Registration abuse protection

Cloudflare Turnstile uses the following variables:

- `VITE_TURNSTILE_SITE_KEY` — public site key
- `TURNSTILE_SECRET_KEY` — server-only secret
- `TURNSTILE_ALLOWED_HOSTNAMES`

Use Cloudflare's official test values only in local or Vercel Preview environments.
Production must use the real site and secret keys restricted to the approved hostnames.

## Razorpay checkout

When checkout is configured, the server creates the Razorpay order from the
selected Delegate Pass and/or canonical event fees. Payment secrets remain
server-side, the checkout
signature and order are verified, and the QR pass stays locked until Supabase
records a verified payment. A failed or cancelled payment never creates a
confirmed pass. The QR contains only an unguessable verification URL, not
sensitive personal information.

Configure these server-only Vercel variables before enabling checkout:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Register this webhook endpoint in Razorpay and subscribe to `payment.captured`,
`payment.failed` and `refund.processed`. A fully processed refund changes the
registration to refunded and immediately deactivates its QR pass:

```text
https://www.cognitoresources.in.net/api/razorpay-webhook
```

Use Razorpay test keys in Preview. Replace them with live keys only after the
Razorpay account is activated and production webhook delivery is verified.
