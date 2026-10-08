# CEREBREXIA organiser operations upgrade

Date: 9 August 2026

## Scope completed locally

- Added a sectioned organiser command centre for Overview, Registrations, Sponsors, Coupons,
  Website Messages, Email Deliveries, Audit Log and System Health.
- Added explicit coupon traffic-light states:
  - green: working now;
  - blue: scheduled;
  - red: inactive, expired or exhausted;
  - neutral: archived financial history.
- Added exact coupon health reasons, remaining capacity, accounted usage and utilisation.
- Added a non-consuming coupon configuration check. It uses the canonical database discount
  function and cannot reserve a coupon, increment usage or create a registration.
- Added safe system-health summaries for database aggregates, Google sign-in configuration,
  Turnstile, Razorpay, transactional email and the retry worker. No secret value is returned.
- Replaced the previous 100,000-row coupon-redemption scan with one service-role-only database
  aggregate.
- Bounded registration, sponsor and delivery queries and added visible truncation warnings.
- Added a development-only synthetic preview. Production builds remove this preview branch.

## Security properties retained

- Admin access remains protected by the existing hardened session cookie, same-origin checks,
  rate limiting and audit logging.
- Coupon codes remain write-only HMAC-backed values. The dashboard receives only masked hints.
- Coupon creation, activation, updates and archival remain server-side operations.
- Payment approval still requires server-to-server Razorpay verification.
- Confirmed and refunded financial records remain non-deletable from the dashboard.
- Provider API keys, webhook secrets, Turnstile secrets and authentication tokens are never sent
  to the browser.

## Verification completed

- TypeScript: passed.
- Automated tests: 76 passed, 0 failed.
- Production build: passed.
- ESLint: 0 errors; 6 pre-existing Fast Refresh warnings in shared UI primitives.
- Production dependency audit: 0 vulnerabilities.
- Repository secret-pattern scan: no provider key pattern found in source, public assets,
  migrations, tests or documentation.
- Responsive local review: desktop, tablet and mobile.
- Complimentary preview check: ₹1,199 subtotal produced ₹1,199 discount and ₹0 due without a
  redemption or registration mutation.

## Controlled production rollout

The live website has not been changed by this upgrade. After organiser approval:

1. Apply `20260809002000_admin_dashboard_performance.sql` to the configured Supabase project.
2. Verify the new aggregate is executable only by `service_role`.
3. Deploy the matching application build to Vercel.
4. Sign in at `/cerebrexia-ops`, open System Health and confirm configuration warnings.
5. Run a non-consuming check against an active 100% coupon and confirm the amount due is ₹0.
6. Run one controlled end-to-end complimentary registration and verify Profile, ticket, email,
   delivery queue and audit log.
