# Team & Entry — local design preview

Status: published on 12 September 2026 with the Team & Entry guide. See `team-entry-guide-release-2026-09-12.md` for deployment and live verification. The notes below record the original local-design checks; recording settings and payment policies were preserved on release.

Preview: `http://127.0.0.1:8083/cerebrexia-ops?preview=dashboard&section=team`. Both the dashboard fixture and the direct Team tab selection require development preview mode; production admin authentication is unchanged. Example names and statuses are labelled as a design preview. Mutations remain disabled in preview.

## Interface

- Compact team rows with Assigned / Needs checkpoint / Access paused labels. These describe account configuration, not a promise that recording is enabled.
- Create login opens in a focused dialog. Existing generated-password and private-copy handling is preserved.
- Manage reveals one person's checkpoints and the assignment form. One day/event is the default scope, with searchable names and explicit bulk-access choices.
- All assignment additions show a confirmation. Removal, account-state changes and password resets retain confirmation and audit-preserving backend operations.
- Entry history and group review have separate sections. No new group-issuance feature flag is enabled.
- Scanner users with multiple assignments choose and confirm one checkpoint for the scanning session. They change it only between scans. Single-assignment accounts use that checkpoint directly. Reloading or signing in again fetches fresh authorisation rather than trusting stored client permissions.
- Scanner headings identify the specific day/event for accepted or repeated scans. Day labels are presentation-only; the original event keys, secure QR reference and backend redemption calls are preserved.
- No automatic date-based selection, new entry opening-time policy, check-out or re-entry mechanism is introduced in this UI release.

## Evidence

- 19 focused tests passed; TypeScript and targeted ESLint passed.
- Production-format build passed; 74 browser output files checked with no configured server-secret values or admission database implementation found.
- Isolated browser → application server → Supabase SDK → local SQL adapter flow passed at 360, 390, 820 and 1440px. It verified login/session privacy, checkpoint confirmation and locking, first admission, duplicate rejection, same QR for Day 2 and a purchased event, Day 3 remaining issued, refund rejection and logout. No production credentials or attendees were used.
- Admin preview checks at all four widths covered management expansion, bulk-access review, disabled preview saving, creation dialog, separate history/group panels and no horizontal overflow. The preview was also checked with agent-browser, with no recorded browser runtime errors.
- Fixture corrections during testing preserved product-choice constraints and aligned test expectations with database date labels. A test locator was narrowed to the manager section so a closing dialog could not be mistaken for the workspace.

Evidence: `/tmp/cerebrexia-team-clean-tests.log`, `/tmp/cerebrexia-team-ui-types.log`, `/tmp/cerebrexia-team-clean-build.log`, `/tmp/cerebrexia-team-clean-browser.log`; browser screenshots and flow records at `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-staff-browser-d1P07j`.

This is a focused UI/scanner-flow verification, not a physical-camera, load, real-payment or complete production-admin mutation test. The existing hosted QA runner was adjusted to support checkpoint confirmation for any later approved deployment, but was not run against production for this design change.
