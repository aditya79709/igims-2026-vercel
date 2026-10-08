# Pass redesign — local review, 7 September 2026

## Release status

Published to Vercel on 7 September 2026 after explicit user approval. The custom domain resolves to deployment `dpl_FwRFvhzvNCYy8VsQkHbFNNNcFAN7`, status READY. No live registrations, payments or notification deliveries were created or modified during testing. See `pass-redesign-release-2026-09-07.md` for the deployment record and remaining verification limits.

Preview: http://127.0.0.1:8083/profile?preview=tickets

The preview contains synthetic demo information and a deliberately invalid, non-admitting pass token. Use **Preview confirmation animation** to see the completion sequence. Preview fixtures are development-only.

## Delivered

- Branded, responsive My Pass wallet with individual pass selection, avatar, registration identity, purchased selections and payment summary.
- Large, high-contrast QR with an unobstructed quiet zone, full-screen viewing and PNG download. Pending and inactive registrations cannot expose an active pass QR through this component.
- PDF download and sharing controls. The same PDF renderer is used for the email attachment; typical registrations fit on one designed ticket page, while long event lists continue onto styled pages without truncating purchases.
- Brief confirmation animation followed by navigation to the matching pass in My Pass. Immediate continuation and reduced-motion support are included. The animation does not create or confirm registrations; existing server-result gates remain in place.
- Privacy-preserving public pass status and a separate authenticated staff lookup for identity, purchased selections, accommodation and current validity. Staff lookup is read-only, rejects unauthorised callers before querying registration data, and clears displayed personal details after inactivity or when the tab is hidden. It does not record attendance.

## Verification

- 132 automated tests passed.
- TypeScript check passed.
- Lint passed with zero errors and six existing React Fast Refresh warnings in shared UI files.
- Production build passed. Building `.vercel/output` is not a deployment.
- 30 broader local browser smoke checks passed, including navigation, event search, registration phone controls, responsive layout, admin preview navigation and reduced motion.
- Dedicated pass checks passed at widths 320, 390, 820 and 1440: layout, QR enlargement, PDF controls, pending-pass restrictions, animation and unauthorised scan guard.
- Screen QR, downloaded PNG and rendered PDF QR decoded to the same synthetic reference using Apple Vision.
- Standard one-page and long-selection three-page PDFs were rendered and visually inspected. Long-selection tests preserve all 18 sample event names.
- Staff lookup tests use isolated session/database adapters to verify permission checks and invalidation states; they are not live check-in tests.

Evidence: `artifacts/pass-redesign/checks.json`, `artifacts/readiness/`, and the rendered screenshots and sample PDFs in `artifacts/pass-redesign/`.

## Limits and remaining release checks

- Live Google sign-in, payment capture, a real authenticated staff scan, and delivery to an actual inbox were not exercised. These require configured test credentials and an authorised end-to-end test. No real payment or email delivery is claimed from this local run.
- The browser test checks the clipboard sharing fallback. Native operating-system share sheets still need a physical-device check.
- Responsive browser emulation is not proof of frame-rate performance on every physical phone.
- The existing PDF font pipeline supports Latin text, not a complete Hindi/non-Latin font repertoire. Embed an appropriate Unicode font before promising multilingual PDF names.
- This is pass viewing/verification, not duplicate-entry prevention or an attendance check-in system.

## Review and recovery

Open the preview on a phone-sized and desktop-sized viewport, inspect the confirmation animation, and download the sample PDF before approving a release.

Sample PDF: `artifacts/pass-redesign/CEREBREXIA-demo-pass.pdf`

Original source snapshots for the changed pre-existing files are in `/Users/aditya/Project/cerebrexia-pass-redesign-UV7gIl`. This folder is a targeted backup, not a complete repository snapshot; new files are listed by this task's changes and should only be removed deliberately if reverting.

## Avatar-circle correction after review

The decorative circle previously sized itself against the whole grid column while the avatar stopped at 220px. At desktop widths it crossed the artwork's top and bottom dividers. The avatar and circle now share a square, maximum-220px container, with the circle inset inside that container. This is scoped to the My Pass artwork CSS; no payment, QR token, profile data or PDF generation logic changed.

`node scripts/pass-avatar-layout.mjs` passes both delegate and events-only variants at 11 viewport widths from 320px through 2560px. It measures circle/image containment and text separation rather than checking horizontal overflow alone. Phone, tablet and desktop artwork screenshots were visually inspected. Evidence: `artifacts/pass-redesign/avatar-fix/`.
