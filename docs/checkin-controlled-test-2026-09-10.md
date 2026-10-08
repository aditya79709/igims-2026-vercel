# Controlled hosted check-in test — 10 September 2026

## Scope

The user authorised preparation of a test team account, test gate assignment and confirmed test passes, with controlled activation before real-phone verification. No festival-wide activation, subscription change, real-attendee check-in, payment charge or email blast was performed.

Main domain remains on `dpl_D77efUdYXhdnvbevbMC8TiR8Crfq`. The candidate is `dpl_84b6XTL1dC6ESjVLu85cEQtJeWek`:

https://published-cerebrexia-2026-o15ndi2no-kradi7970-5870s-projects.vercel.app/staff/scanner

Deployment used `--prod --skip-domain`; do not promote this test-mode deployment to the main domain.

## Isolation

- Candidate-only `STAFF_CHECKIN_TEST_MODE=true` restricts recording to the designated team username and group roster operations to the designated QA booking.
- Existing HttpOnly/Secure/SameSite-Strict team sessions, origin validation, live assignment checks, server-only RPCs and atomic admission transactions remain enforced.
- Preview origin support matches only the exact server-provided HTTPS `VERCEL_URL`, never arbitrary request hosts or wildcard domains.
- One test login has three synthetic event assignments: automated verification, phone camera and wrong-event rejection, all at `Main Gate (Test)`.
- Two explicitly complimentary ₹0 bookings (single + two-person group) belong to the verified organiser account. They grant only synthetic event entitlements; no actual festival-day access.
- The wrong-event test assignment is deliberately absent from the passes.
- Original test notification jobs were cancelled inside the same transaction before commit. No Razorpay verification was fabricated or bypassed.
- Passwords were randomly generated and stored hashed by the existing team-account RPC. The existing `raj79` account was not modified.

## Correctness fix found by hosted testing

`clearStaffCookie()` originally omitted `Secure` when expiring the production `__Host-` cookie. H3 rejects that serialization even after the database session has been revoked, producing a sign-out warning. Expiry now retains `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`. A regression test executes the actual H3 cookie serializer for production and development.

## Verification

- Focused SQL, password, ownership, RLS, access and rollout tests: 11 passed before the cookie fix; added actual cookie-serialization regression passed.
- TypeScript check passed; production builds succeeded. Client output boundary check covered 74 files with no configured server-secret values or admission implementation leaked.
- Hosted browser camera test fed a genuine test QR frame through Chromium's simulated camera, the production ZXing reader, TanStack handler and hosted Supabase database.
- First scans recorded exactly three accepted entries (single + two individual members). Repeat scans, wrong-event scans, unassigned gates and unauthenticated requests were rejected appropriately.
- Shared group QR was rejected with identity review required. Approved member IDs and QR tokens remain stable; wrong-owner roster access returns no data.
- Admin history RPC returned all three accepted delegate identities.
- Scanner layout checked at 360, 390, 820 and 1440 CSS pixels.
- Phone-camera event entitlements remain unused for all three participants at handoff. Physical-phone permission, focus/lighting and actual organiser workflow are still pending.

## Private handoff and recovery

Private login, test QR HTML and detailed reports are outside the repository at `/Users/aditya/Project/Cerebrexia-Checkin-Test-xF4MoF`. Do not copy their contents into source, Vercel env values, logs or public issue trackers. Operator preparation/browser scripts are excluded by `.vercelignore`.

Before hosted mutations, an authenticated encrypted database archive was verified at `/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-09-10T10-13-56-758Z-2MMJzj`; authentication, checksum and archive-readability checks passed. This is not a new full restore drill.

Before general activation: obtain successful real-phone test evidence, create personal coordinator logins and actual event/day/gate assignments, decide production rollout scope, then deploy with normal feature flags and without test-mode restrictions. Do not use a shared default password or real attendee's unused QR as a test fixture.
