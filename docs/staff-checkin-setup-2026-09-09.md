# Check-in Team — local implementation and rollout

Current status (11 September): **production entry recording is enabled for authorised team accounts at `/team/scanner`.** New group-pass issuance remains disabled. See [live activation and verification](live-entry-activation-2026-09-11.md) for the current configuration; the rollout notes below preserve the earlier release history. The reviewed migrations are installed, Team & Entry manages individual team logins, and existing registration details, payment status and QR credentials are preserved. Original release: [9 September record](checkin-team-release-2026-09-09.md).

## What is built

- `/team/scanner`: individual team username/password login, separate from Google/customer and organiser authentication. Old `/staff/scanner` bookmarks redirect here. Camera permission is requested only after starting the scanner; manual secure-QR input is also available.
- Admin `/cerebrexia-ops` → **Team & Entry**: create team logins, assign festival day/event and gate, disable/re-enable access, reset passwords, attendance history and group-roster review. Destructive access changes require confirmation. Passwords appear once to the authenticated organiser; send them privately, never in a public group.
- Each staff account has one active session. Re-login, password reset and disabling revoke previous access. Sessions expire after eight hours or 30 minutes idle. Passwords use independently salted scrypt; cookies are HttpOnly, SameSite=Strict and Secure with a `__Host-` prefix in production.
- Scanner authorization is checked in the database on every scan, including current account state, session, assignment, payment, event entitlement and expiry. First valid scan consumes only that event/day. Concurrent repeats return the original check-in and do not create another admission.
- Logs identify staff, time, gate and result. They store a QR hash, not the QR bearer credential. Rejected scans do not disclose participant details. Attendance totals count event admissions, not unique people.
- A group booking QR cannot admit an entire group. The paid booking owner supplies the complete roster in My Pass. An organiser reviews and approves it before individual member QRs are issued. Approved names are locked; each member has a stable, distinct `CRB26-Gxxxxx` ID and random QR token. Names, colleges and tokens are not publicly exposed. Refunding the parent booking revokes its member passes.
- Existing single-person IDs, QRs, prices, payment verification, PDFs and email flows are preserved. Group member cards support QR enlargement/download; the existing booking PDF remains the booking document. This change does not add group-member email delivery or a new member-PDF format.

## Display terminology

The student/friend-operated scanner is labelled **Check-in Team**. Use **Check-in Team Login**, **Username** and **Password** on the login screen. In the admin dashboard, open **Team & Entry → Team Logins → Create Team Login**. Each team member still receives an individual login and event/gate assignment. Internal identifiers and permissions are unchanged; the scanner URL is now `/team/scanner` with a redirect from the old address.

## Local evidence

- Terminology update rechecked: TypeScript passed; 11 targeted access, SQL, endpoint and navigation tests passed. The real local browser/handler/SQL flow passed again at 360, 390, 820 and 1440 px with the new labels. Evidence: `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-staff-browser-sf583a/`. Physical-camera and production activation checks remain outstanding.

- `npm test`: **159 tests pass**, including migrated SQL, staff sessions, owner isolation, gate checks, refunds, explicit group approval, credential stability, forced RLS, privileged-RPC denial for browser roles and scroll-navigation state.
- `npx tsc --noEmit`: passed.
- Production Vercel-format build: passed. No deployment performed.
- `npm audit --omit=dev --audit-level=high`: zero vulnerabilities reported.
- `scripts/check-pass-client-boundary.mjs`: no configured server-secret values or admission implementation found in 74 browser output files; additional staff RPC/hash markers absent.
- `scripts/admission-concurrency.mjs`: native Postgres, ten independent connections and password sessions → one admission, nine duplicates. Tests also cover reset/disable during an in-flight scan, concurrent group approval, member scans and refunds.
- Supabase CLI security advisors against the isolated migrated Postgres database: **No issues found**. This is not an audit of the live Supabase project.
- `scripts/staff-flow-browser.mjs`: real browser → TanStack server handlers → Supabase SDK → isolated HTTP RPC adapter → SQL → rendered result. Passed at **360, 390, 820 and 1440 px**: login, HttpOnly cookie, admission, duplicate rejection, refund rejection, sign-out, no horizontal overflow or browser runtime errors. Mobile admin design preview also passed. The adapter is test tooling, not an application authentication bypass.
- Browser evidence: `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-staff-browser-nsuNa5/`.
- Synthetic native Postgres evidence after group-ID collision handling: `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-admission-pg-Msdxq4/` (stopped; concurrency and security advisor passed).
- Backup before this staff build: `/Users/aditya/Project/cerebrexia-staff-password-backup-4EGyV6/`.

The first admin-preview browser run encountered a Vite dependency re-optimization reload before hydration. The browser test now waits for page hydration/network completion; the repeated full flow passed. Two initial SQL fixture mistakes were corrected to match existing product/status constraints; production constraints were not weakened.

## Production rollout — steps 1–4 completed, activation still required

1. Confirm the currently linked production Supabase project and its migration history. Back up the database and retain the current Vercel deployment. Do not blindly push every historical migration in this repository.
2. Apply only the reviewed, missing migrations in order:
   - `20260908132851_participant_admission_checkin.sql`
   - `20260909080000_staff_password_access.sql`
   - `20260909081000_group_member_admissions.sql`
3. Verify forced RLS and grants in production, run Supabase security advisors, and verify the server service-role client can execute the new RPCs. Anonymous/customer roles must not access staff tables or admission mutations.
4. Deploy the application initially with `STAFF_CHECKIN_ENABLED=false` and `STAFF_GROUP_PASSES_ENABLED=false`. These are server-only flags, never `VITE_` values. Keep the existing strong `REGISTRATION_RATE_LIMIT_SECRET`, Supabase service credential and admin-session configuration. No new email or Razorpay key is needed for staff check-in.
5. In the protected admin dashboard, create the actual volunteers and assign their exact event/day and gate. Share each generated password privately. No default/shared staff password is provided. A lost displayed password is reset, not retrieved.
6. Validate a designated, authorised test pass on the real hosted stack and physical Android/iPhone cameras, using two separate staff devices. Confirm unauthorised/disabled access, duplicate rejection, correct event scopes and audit records. Test a reviewed group roster when enabling group passes. Do not use a real attendee’s unused entitlement as a smoke-test target.
7. Only after this verification, enable the required flags in the deployment’s effective **runtime and build configuration**. The previously published release used a deployment-level `STAFF_CHECKIN_ENABLED=false` override; ensure it is not silently retained on the replacement deployment.
8. Keep an organiser at the gate for identity corrections and connectivity problems. There is deliberately **no offline or frontend-only admission override**. If a request times out, retry the same QR: it will either admit once or report the original admission.

To stop check-in safely, disable `STAFF_CHECKIN_ENABLED`; retain logs and consumed entries. Do not delete staff/admission tables or restore an old database over current attendance. Disabling group passes also stops public group-pass verification, so coordinate that change with organisers if passes have already been distributed.

## Remaining limitations to verify before an event

- Physical camera scanning, real hosted Supabase/PostgREST behavior and production latency still need the controlled staging/live verification above. Browser viewport tests are not measurements of every real phone or 120 Hz display.
- Existing legacy event selections without stable event IDs are not guessed into new entitlements; the organiser must review them. Unpaid/demo bookings never become valid admission just because a roster was submitted.
- Group member correction after issuance is intentionally not a self-service operation. There is no silent identity replacement, bulk free-entry switch or payment-state override in this staff workflow.
- This local build does not claim zero possible bugs or unlimited traffic capacity. Backups, operational staffing, a stable connection and the production checks remain necessary.

## Second requested task: scroll-aware menu (now published)

Implemented locally without changing navigation labels, destinations, payment handlers or the glass design. The fixed menu slides out while scrolling down (24 px threshold), returns while scrolling up (10 px threshold), and remains visible within 120 px of the top. Open mobile menus, open Pronites menus and keyboard focus keep navigation accessible. Tiny movements and elastic overscroll are ignored. A passive listener batches work into animation frames and only changes React state when thresholds change. Small viewport-height changes from mobile browser chrome do not reset visibility. Reduced motion disables the slide.

`scripts/navigation-scroll-browser.mjs` passed all eight combinations of 360/390/820/1440 px and normal/reduced motion, including hide/show, jitter, mobile-menu pinning, Escape, keyboard focus, home navigation and overflow/runtime checks. The test caught and prompted fixes for focus-style precedence and the existing global reduced-motion duration override.

Menu evidence: `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-navigation-scroll-L8ZrL4/`.
Separate menu backup: `/Users/aditya/Project/cerebrexia-scroll-menu-backup-e6Uq5l/`.

Local previews: `http://127.0.0.1:8083/events`, `http://127.0.0.1:8083/team/scanner`, and `http://127.0.0.1:8083/cerebrexia-ops?preview=dashboard` (select Team & Entry). The admin design preview cannot create real credentials or mutate data.
