# Check-in backend fixes — production release, 10 September 2026

## Published

- Main site: https://www.cognitoresources.in.net/
- Deployment: `dpl_ER9zUCk873znCxfBjy4kPd17LGyj`
- Build: https://published-cerebrexia-2026-fjv2tfkpl-kradi7970-5870s-projects.vercel.app
- Framework/runtime: TanStack Start, Node.js 24.x.
- Source: existing local repository, not a Git checkout; no commit identifier.
- Approach: production build without assigning the custom domain, smoke checks, then promote the tested build to the main domain. Existing deployment retained for rollback.

## Changes released

1. Fixed team sign-out cookie expiry: production `__Host-` cookies retain Secure, HttpOnly, SameSite=Strict and Path=/ when deleted. The database session is revoked first; the frontend now returns cleanly to the team login screen.
2. Added server-side controls for exact-origin, designated-team and designated-group testing. These controls let the separate controlled-test deployment work without opening all event admission.
3. Added regression tests for cookie serialization and test-rollout authorization. Existing staff passwords, assignments, registration/payment logic and participant data were preserved.

No new migrations, participant charges, outgoing emails, subscription changes or real-attendee check-ins were performed for this release.

## Access and operations

- Organiser management: https://www.cognitoresources.in.net/cerebrexia-ops → **Team & Entry** → **Create Team Login**, access assignments and entry history.
- Coordinator sign-in: https://www.cognitoresources.in.net/staff/scanner
- Customer passes: https://www.cognitoresources.in.net/profile
- Delivery troubleshooting: admin → **Email deliveries**.
- Website and server functions run on Vercel project `published-cerebrexia-2026`; registrations, profiles, team access and entry records remain in Supabase project `yjlcqepuhhqxafuykbbz`.

## Verification performed

- 12 focused password, SQL lifecycle, RLS, endpoint, rollout and actual cookie-serialization tests passed.
- Production build succeeded in 25 seconds.
- Candidate HTTP checks: home, registration, profile, admin and scanner returned 200. Profile/admin/scanner responses use private/no-store caching.
- Live-domain team login succeeded. UI kept recording unavailable as configured. Logout returned to the login form; a direct database count confirmed zero remaining sessions for the test login.
- Scanner browser checks reported no runtime errors.
- Vercel error-level logs for this deployment returned zero results during the final 15-minute post-deploy check. Continuous monitoring and log drains were not verified or configured in this release.
- Supabase service API returned 18 registration records and 8 profiles; the anonymous role was denied the privileged team-management RPC.
- The existing controlled-test automated event still has exactly three accepted entries and three test-gate assignments.
- Earlier controlled preview: 13 hosted checks passed, including the real QR decoder with a simulated camera, duplicate rejection, individual group-member QRs and 360/390/820/1440px layouts. Those results were reused, not represented as a new physical-device test.

## Deliberate limits and outstanding item

Main-domain build and runtime explicitly retain `STAFF_CHECKIN_ENABLED=false`, `STAFF_GROUP_PASSES_ENABLED=false` and `STAFF_CHECKIN_TEST_MODE=false`. Test-mode flags were not promoted from the controlled preview. The separate test scanner remains usable on its original exact deployment URL. Physical-phone testing and actual event/day/gate assignments remain prerequisites for general entry recording and group-member issuance.

Delivery inventory was 13 sent, 4 cancelled QA jobs and 1 older failed delegate confirmation. Its stored failure says a verified Google email is required. That record needs verified account/email resolution before a safe retry; verification was not bypassed and an email was not sent by this deployment.

Real payments, new Google OAuth sessions, actual email inbox delivery and sustained 5,000–8,000-user load were not end-to-end tested in this focused release. This is not a guarantee of a fault-free backend or continuous monitoring.
