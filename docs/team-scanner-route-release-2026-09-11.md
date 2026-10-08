# Team scanner route and verification — 11 September 2026

Later update: the organiser subsequently approved main-domain entry recording. It is now enabled; see [the activation record](live-entry-activation-2026-09-11.md). Disabled-status statements below describe this earlier route-only deployment, not the current live state.

## Change

The scanner's canonical address is `/team/scanner`. Old `/staff/scanner` bookmarks (including the trailing slash) receive a private 308 redirect. Client-side navigation also redirects; queries and fragments are retained. Admin scanner links, copied team-login instructions and the pass lookup link now use the team address. Internal database names, sessions, passwords and pass tokens are unchanged.

Camera permission is allowed only on the new scanner route. Both old and new private paths retain no-store caching, no-referrer and noindex headers. Existing auth return paths map old scanner links to the new address. No database migration is needed.

The misleading disabled message was replaced with: “Entry recording is temporarily disabled pending final QR testing and organiser activation.” This is a feature-switch message, not a database diagnostic.

## Evidence

- 18 focused tests passed, including legacy redirects, fragment preservation, auth return validation, camera/header scope, SQL admission lifecycle, password/session security, bulk grants and endpoint authorization.
- Isolated browser → actual application handlers → Supabase SDK → local SQL adapter passed at 360, 390, 820 and 1440px: login, one accepted entry, repeat rejection, refunded-pass rejection, logout and responsive layout. Admin preview checked. No real participant data used.
- Hosted recheck on the existing controlled-test deployment passed 13 checks, including a QR image through a simulated camera and the production decoder, correct participant, repeated single/group QR rejection, wrong event, unauthorized/no-session request, unassigned gate, layouts and logout invalidation. One earlier network timeout on the final post-logout request did not repeat in the complete rerun.
- TypeScript, production build and browser/server secret boundary check passed.
- Read-only hosted database check confirmed 18 registrations, 8 profiles, 72 assignments, zero remaining QA login sessions, three accepted automated-test entries and two pre-existing phone-test entries. No new accepted entries were consumed in this recheck. Anonymous database scanner execution remains denied; team tables have forced RLS.

Evidence files are local/private: `/tmp/cerebrexia-team-final-tests.log`, `/tmp/cerebrexia-team-hosted-final.log`, and `/var/folders/0z/t5vfx3_97d9cfb88t3_0c0y40000gn/T/cerebrexia-staff-browser-WeI4RE`.

## Release scope

Vercel initially rejected unscoped deployment attempts with “Not authorized”; explicitly selecting the existing `kradi7970-5870s-projects` team allowed deployment. No account, subscription, project link or secrets were changed.

Published production deployment: `dpl_2fE7UY9EekegJTdHQBGkqgYtdWAm`, https://published-cerebrexia-2026-y11efmdm2-kradi7970-5870s-projects.vercel.app. READY; TanStack Start / Node.js 24; build completed in 27 seconds. The repository is not a Git checkout, so there is no commit SHA. Previous main deployment: `dpl_FrhQZtTTPZ9A5jhPVzSx3rLZSyxw`.

Candidate HTTP checks passed before promotion. Vercel then promoted it, and a fresh inspect of `www.cognitoresources.in.net` resolved to this deployment. On the live domain, opening the old URL redirected to `/team/scanner`, QA team login succeeded, the corrected disabled message rendered, and sign-out returned to the login form. No browser runtime errors were reported. The deployment error-log query returned no error-level entries at the time of checking; no new drains or continuous monitoring were configured. General recording flags remained off. Release notes were updated locally after the build; they do not change application behavior.

General entry recording and group issuance remain off (`STAFF_CHECKIN_ENABLED=false`, `STAFF_GROUP_PASSES_ENABLED=false`, `STAFF_CHECKIN_TEST_MODE=false` on main). The existing controlled-test deployment remains available at its old `/staff/scanner` address; its exact origin restrictions were not changed. Automated camera checks do not prove physical-phone focus/lighting. Existing phone-event entries indicate testing activity but the user has not yet confirmed the complete physical-device checklist. No real-payment/email/OAuth or capacity test was performed in this scoped route change.
