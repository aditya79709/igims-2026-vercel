# Pass and check-in: local review candidate

**Release update, 9 September:** the pass/PDF/QR presentation and gated scanner page are now published. Admission recording remains disabled, the migration below is not applied to production, and the glass experiment remains development-only. See [release record](pass-checkin-release-2026-09-09.md).

The following records the original local review. No real registration, payment, email or staff account was changed during that review or release.

The organiser confirmed one admission per selected event/day. Admission stays disabled until deployment review and staff setup are complete.

## Open the previews

- My Pass: `http://127.0.0.1:8083/profile?preview=tickets`
- Separately reversible glass experiment: `http://127.0.0.1:8083/?glass=preview`
- Staff sign-in/gate: `http://127.0.0.1:8083/staff/scanner`
- PDF: `artifacts/pass-redesign/profile-390.pdf`
- Long-selection PDF: `artifacts/pass-redesign/long-event-list-demo.pdf`

The design fixtures say DEMO and are **not valid tickets**. No fake verification endpoint is provided. The navbar experiment is development-only and remains off without its query flag. It approximates glass with backdrop blur, a bevel, reflections and scroll settling; it does not reproduce Apple's proprietary native Liquid Glass renderer.

## Findings and changes

1. Previous PDF generation deliberately added pages when names/events overflowed. The replacement uses one A4 artboard, a separate identity area, avatar, high-contrast QR and two-column access summary. Long event titles are abbreviated on the PDF; full names remain in My Pass. Up to 18 event summaries are listed, followed by an explicit additional-event count when needed. Identity text fits within fixed bounds rather than overlapping. Very large legacy identity values return a controlled export error.
2. Profile/PDF QR generation previously used `window.location.origin`. A PDF made on localhost pointed another phone to its own localhost. Profile, downloaded PDF and newly generated email now share the canonical public URL. Existing random pass tokens and Delegate IDs are retained. This is a confirmed code defect, **not a diagnosis of every historical failed scan**; no real failing customer QR was supplied for comparison.
3. Previous organiser verification was read-only. New `/staff/scanner` records an admission only after a protected POST and an atomic database transaction. The old details screen now explicitly says it does not grant entry.
4. The global Permissions-Policy blocked all cameras. Only the exact `/staff/scanner` document permits `camera=(self)`; microphone/location stay disabled. Private pass/staff responses use no-store, noindex and no-referrer.
5. My Pass has larger labels, clearer selection, a bounded avatar without the overlapping ring, a large undecorated QR, fullscreen QR, PDF and private share actions. Pending/unconfirmed passes keep their QR/download actions locked.
6. The existing server-confirmed celebration already distinguishes complimentary, demo and paid registrations. It was retained and verified rather than introducing a frontend payment-confirmation path.

## QR architecture and security decision

The approved refined approach reuses the existing cryptographically random UUIDv4 `registrations.pass_token` as an opaque bearer credential. A lookup must match the database, current paid state, event/day entitlement and active staff assignment. Changing a reference to a random value does not create a valid ticket. Personal data and predictable Delegate IDs are not encoded.

This candidate does **not** implement the original attachment's alternative `CRF1` HMAC format. No `QR_SIGNING_SECRET` is needed for this opaque-reference design. Introducing a second format without a legacy migration would break already emailed passes. If HMAC signing is still required, approve a versioned compatibility/rotation plan first; do not just replace existing codes.

Only active Google-authenticated staff with a protected `event_staff` record for the selected event AND gate can consume an entry. Editable user metadata never grants a staff role. `getUser()` rechecks the authenticated user. Strict origin and payload checks run on the POST; service credentials remain server-only. A persistent staff-UUID bucket caps requests at 60/minute without changing checkout's rate limits.

One registration has independent entitlements for each purchased event and (when the Delegate Pass is included) each festival day. Entry into day 1 does not consume day 2 or a purchased competition. The first accepted check-in consumes only that entitlement. A public GET never does. A screenshot of a real unused QR can still be shared; staff must compare the returned participant identity with a valid card.

The transaction locks the registration before the entitlement, rechecks payment/expiry/revocation, conditionally marks only an issued row used, and inserts its audit record. Concurrent refund/rotation and duplicate scans cannot produce a second acceptance. Refunds/cancellations revoke unused and used entitlement status while preserving check-in history. All normal scan outcomes are audited using a SHA256 hash, never the complete credential. Requests beyond the rate limit are refused without creating unbounded audit rows.

## Database candidate

Migration: `supabase/migrations/20260908132851_participant_admission_checkin.sql`

New tables:

- `event_staff`: protected Google user/event/gate assignments, roles and active flag.
- `admission_entitlements`: unique `(registration_id,event_key)` with expiry and original entry record. Owner ID supports an indexed RLS policy without exposing the private registrations table.
- `ticket_scan_logs`: entry outcome, entitlement when identifiable, staff, gate, timestamp and QR hash.
- `staff_scan_limits`: bounded per-staff rate bucket.

Every table has forced RLS. Anonymous users have no access; participants may read only their own entitlement records and cannot change anything. Browser roles cannot execute sensitive RPCs. New RPCs use `SECURITY INVOKER`, fixed search paths and service-role-only EXECUTE grants. No existing security policy was weakened.

`issue_registration_admissions` issues idempotently only for a paid single-person 2026 registration. An after-confirmation trigger covers new confirmations, including genuine server-approved complimentary registrations. Old eligible registrations are safely backfilled during a staff scan. No destructive backfill runs when the migration is applied.

### Staff setup — only after staging approval

1. Each volunteer signs in with their own Google account. Resolve the exact Supabase Auth user UUID through the trusted dashboard; never guess it or use a frontend role toggle.
2. Review the actual purchased event IDs in registration snapshots. Event scope keys are `event:<catalogue-id>` or `day:2026-12-18`, `day:2026-12-19`, `day:2026-12-20`.
3. In a trusted database-admin session, use a reviewed statement like this (replace the example UUID and gate before execution):

```sql
insert into public.event_staff (user_id,event_key,event_name,gate,role)
values ('REPLACE_WITH_VERIFIED_STAFF_UUID'::uuid,
        'day:2026-12-18','Festival day / 18 December','Gate A','scanner')
on conflict (user_id,event_key,gate) do update
set active=true,role=excluded.role,event_name=excluded.event_name,updated_at=now();
```

Do not grant table writes or RPC EXECUTE to `authenticated`. Disable a staff assignment using `active=false`; the next POST rechecks it. Supervisor/admin labels do not grant cross-event bypasses. This candidate does not add a staff-management tab to the organiser dashboard; assignments and audit inspection currently use the trusted database dashboard.

### Issue, revoke and replace

- Confirm registrations only through the existing verified-payment/authorised complimentary/organiser approval workflow. Merely displaying a success screen never issues admission rights.
- Resending a confirmation email keeps the same token/Delegate ID and does not charge again.
- A refund/cancellation immediately invalidates scanning, even if a previously downloaded PDF still looks confirmed.
- Replacing a lost/shared reference must be a deliberate organiser action under a locked registration transaction. Generate a new random `pass_token`, record an organiser audit entry, then notify the owner through the existing resend flow. Never reset consumed entitlement rows. Native tests prove the old code fails and the replacement still reports already-used entries.
- **A self-service or dashboard QR-regeneration action is not implemented in this candidate.** Do not advertise it as available or rotate real customer QR values as part of deployment.

## Configuration and release gate

Existing Supabase server credentials, Google auth, payment verification and transactional-email configuration are reused. Keep all service/API keys server-only. `@zxing/browser` is pinned to `0.2.1`; it loads only when Start scanner is pressed.

New variable: `STAFF_CHECKIN_ENABLED=true` enables admission recording. Missing/false means no admission writes. Do not set it in production until the release gate is met. Do not use a `VITE_` public variable for this control.

Before a separate production deployment:

1. Resolve group identities/legacy selections and the remaining limitations below.
2. Apply the additive migration to an isolated Supabase staging project, review grants/RLS and run Supabase security/performance advisors there. Those hosted advisors were not run against production in this task.
3. Assign real staging staff identities and enable the server flag in staging. Use synthetic registrations and provider test mode, not paid customer records.
4. Complete Google sign-in → authenticated scanner → real staging RPC → result checks, plus the physical-device checklist below. These integrated hosted checks cannot be inferred from SQL/unit tests alone.
5. Obtain production approval, apply the reviewed migration, deploy to the existing Vercel project, verify headers/auth/read-only routes, then enable entry only when ready. Do not add the development glass flag to production.

To roll back the entry feature, disable its flag first. Preserve audit tables and used entitlements; do not drop them or reset admissions. A local pre-change source backup is at `/Users/aditya/Project/cerebrexia-pass-checkin-backup-AOQ9t6/`.

## Verification evidence

- 148 automated tests passed, including existing payment/coupon/notification tests and new admission/HTTP-boundary tests.
- TypeScript check and production build passed.
- Checked 72 browser output files against locally configured server-secret values: none found. No admission database implementation was present in the client output. Values were not printed.
- Lint of application source and new/changed tests/scripts: zero errors; six pre-existing React Fast Refresh warnings. Repository-wide lint still reports 29 pre-existing formatting errors in `artifacts/dark-release/smoke.mjs`; that unrelated artifact was not edited.
- All migrations ran against isolated PGlite. Tests cover paid issuance/idempotency, duplicate, invalid/missing QR, wrong event/gate, inactive/non-staff user, unpaid/failed/demo, group block, expiry, revocation, refund, token rotation, owner isolation, blocked writes and persistent rate limiting.
- Isolated native PostgreSQL 18.4 with **10 separate connections and 10 different staff identities**, using service-role permissions: exactly **1 accepted + 9 already_used**. A scan waiting behind a refund transaction returned revoked. Rotation did not reset usage. This is an actual concurrency test, not a serialized Promise.all PGlite test. Production version parity still needs staging verification.
- Browser checks at 360, 390, 768 and 1440px: no horizontal overflow/runtime errors; QR dialog fits; PDF downloads; pending QR/PDF locked; celebration returns to wallet with the same QR; unauthenticated scanner controls absent.
- PDF page-count assertion: exactly one page. Rendered long-selection and browser-downloaded PDFs inspected. Apple Vision decoded the profile QR, long-selection PDF render and downloaded PDF render to the identical canonical demo reference.
- No real emails/payments were sent. Tests validate existing queue behaviour, not delivery into a customer's mailbox in this session.

Scripts: `tests/admission.test.ts`, `tests/admission-endpoint.test.ts`, `scripts/admission-concurrency.mjs`, `scripts/pass-local-verification.mjs`, `scripts/pass-pdf-samples.mjs`, `scripts/verify-pass-qr.swift`. Artifacts are under `artifacts/pass-redesign/`.

## Remaining limitations — not a complete production-ready declaration

1. Existing group registrations store a count, not each participant's identity. They return `identity_required` and do not admit multiple people on the buyer's QR. My Pass/PDF indicate the review requirement. Individual member roster collection, identity approval and per-member credentials are still required to support group admission.
2. Legacy event strings without a stable stored catalogue ID and standalone legacy Pronites need an organiser-reviewed entitlement mapping. They are not guessed or automatically granted. The 2026 Delegate Pass maps to three day admissions; do not use a day scope at multiple separate gates if additional per-performance admission is required.
3. No hosted end-to-end staff login or physical Android/iPhone camera permission/cleanup test has been completed. Browser emulation does not prove physical camera behaviour or 120Hz performance.
4. Staff assignment UI, audit-log UI and safe regeneration UI are not added. Trusted database administration is required for assignments/audit review.
5. PDF core fonts retain the existing Latin-character limitation; full Hindi/other-script font embedding/shaping is not implemented. Validate international-name samples before release. PDF summary truncation is explicit and must not replace the full digital purchase record.
6. Exact Apple Liquid Glass is not available as a cross-browser web material. This is an opt-in approximation with reduced-motion/transparency fallbacks, not a claim of native equivalence.
7. The candidate expiry cutoff is 05:00 IST after each festival day (and 21 December for undated competitions). This is a provisional operational cutoff, not a published programme time. Review it with the organiser and actual schedule before enabling live check-in.

## Physical-device checklist

On Android Chrome and iPhone Safari, open the scanner directly over HTTPS (not inside another app's embedded browser):

- Sign in as an assigned staff account; compare with an unassigned account.
- Camera does not start before Start scanner. Rear camera preferred, text/buttons readable, viewfinder fits.
- Deny camera permission: useful guidance and manual fallback. Grant later: retry works.
- Rapidly press Start, stop while permission is pending, change tabs, rotate phone, navigate away: no duplicate streams or lingering camera indicator.
- If entering through an SPA page whose original document denied the camera, reload the scanner URL directly so the scoped Permissions-Policy is applied.
- Test a genuine staging pass, same pass twice, wrong event/gate, fake UUID, malformed/oversized code, expired/revoked/unpaid pass and a group booking.
- Scan printed and dim-screen QR at normal distance. Compare name and valid identity card.
- Put the same QR before two phones: only one acceptance; all others show original gate/time.
- Disconnect during verification: no assumed success. Retry that QR; the backend either accepts once or reports the previous acceptance.
- Scan next is required after each result. Camera tracks stop on exit/background. No QR contents in analytics/console logs.

References: [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [ZXing browser API](https://github.com/zxing-js/browser), [camera secure-context/permission requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).
