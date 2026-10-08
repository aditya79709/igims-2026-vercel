# Organiser data workspace release — 2 October 2026

## Published version

Live: https://www.cognitoresources.in.net/cerebrexia-ops

Deployment `dpl_Ctp4Sap6R4Sz9hMsAcZYgZ1edWGv` was cloud-built using the existing production-managed environment, initially deployed with `--prod --skip-domain`, checked, then promoted. Vercel inspection of the custom domain confirms that exact deployment is Ready.

Rollback deployment: `dpl_8551tNpSK8KisfzpHPADfQAYVNGi`. Promote that existing deployment for a UI/application rollback. The additional count-only reporting function can remain installed; it does not change customer records or require a data restore.

## What changed

- Four aligned overview cards distinguish accounts that have signed in, distinct positive-paying booking owners, confirmed bookings (including complimentary), and recorded revenue.
- A two-series 30-day line chart and expandable exact-value table use India Standard Time. The chart describes account/booking creation, not website traffic or currently online users.
- Payment-status bars and metric definitions clarify bookings versus individual group participants. Demo bookings do not become real revenue.
- Coupon management shows searchable status cards first. The full editor opens only for Create/Edit, avoiding a long form before existing coupons. Working/scheduled/not-working text accompanies the coloured indicators. A safe pricing check is explicitly not a customer-eligibility, payment-gateway or redemption test.
- Dashboard fonts, numerical alignment, minimum label sizes, focus rings, spacing and responsive grids were improved without changing the public site's theme.
- Email health now uses complete database totals, not only the latest 150 queue entries. If newer reporting is unavailable, pending/processing are explicitly combined rather than invented as individual zero totals.
- Organiser logout now atomically increments the shared credential session version before clearing the cookie. A copied older cookie is rejected. The control clearly says it signs out all organisers; the password is unchanged. Database failure does not produce a false successful logout.
- Existing image-map and route-error TypeScript annotations were corrected without changing their runtime visuals. PDF colour tuple calls are type-safe; the prior long-name layout fix remains.

The experimental My Pass artwork remains development-only. This release does not promote that trial or replace homepage artwork. QR payloads, payment rules, customer authentication and event/day entitlement consumption remain unchanged.

## Reporting and preservation

Only migration `20261002020000_admin_dashboard_analytics.sql` was applied to the validated active project `yjlcqepuhhqxafuykbbz`, in a guarded transaction with short timeouts and migration-history recording. It adds a read-only, count-only SECURITY DEFINER routine with an empty search path. Execution is denied to public/anonymous/customer roles and granted only to the service role.

The transaction checked registration fingerprints plus account/profile/coupon/redemption counts before and after installation. They matched. No attendee, payment, coupon or admission record was rewritten or deleted. A fresh encrypted backup was authenticated, checksum-checked and archive-inspected first:

`/Users/aditya/Project/Cerebrexia-Database-Backups/cerebrexia-2026-10-01T20-25-39-768Z-vCa3i9`

This backup verification is not a complete new restore drill, automatic backup schedule or off-site backup.

The live aggregate found one positive-value confirmed booking with no linked account owner. The dashboard flags the inconsistency when paying-owner count is zero despite paid records. Do not guess an owner or rewrite that registration; reconcile against the existing receipt/organiser records.

## Verification

- Full automated suite: 198/198 passing, including real isolated PostgreSQL analytics, coupon/payment lifecycle, scanner authorisation/repeat-entry, role denial and cookie-revocation checks. Synthetic tests do not admit real attendees or charge money.
- Full TypeScript check passes; targeted changed-source lint passes.
- Local production build and Vercel's clean-install Linux/Node 24 build pass. Dependency audit reports zero known advisories. This is not proof of no security defects.
- Local dashboard at 320/390/820/1440px: all ten navigation sections, chart, 30-row table, coupon search, editor open/close, and complimentary ₹0 dry-run passed; no observed horizontal overflow or JavaScript page errors.
- Candidate and custom-domain checks: eight public/private-login routes at 390/820/1440px (24 checks per deployment). Development-only admin preview cannot expose data in production; anonymous organiser access remains denied.
- Candidate and custom-domain scanner/My Pass checks: six checks per deployment, including no-store/private policies, camera permissions and anonymous access denial. Development-only ticket previews do not activate in production.
- macOS native QR decoding passed for the four demo QR images at 320/390/820/1440px and the rendered one-page sample PDF, matching the canonical demo URL. These are not a new physical-phone camera test or a real attendee admission test.
- Browser build heuristic and configured-secret comparison found no recognised private credential or admission-server implementation leakage. Vercel redacts 27 sensitive production exports; inaccessible values cannot be compared locally. No passwords or personal records were printed.

## Explicit limits and remaining work

1. **Strix did not run.** No connected Strix tools or CLI were available in this session, and no completed report was supplied. The requested `fix-security-vulnerabilities-with-strix` skill requires validated findings and a Strix retest; these cannot be claimed. The cookie flaw was fixed and regression-tested independently, not represented as a Strix-validated finding. No paid scan or credit purchase was made.
2. **Live authenticated organiser browser check is not completed.** Vercel's exported organiser password is `[SENSITIVE]`; the test stopped before attempting a login. The password was neither guessed nor changed. An organiser should privately sign in and confirm Overview/Coupons/Accounts show the real data. Local authenticated-design interactions and production SQL reporting were verified separately.
3. **Real-phone camera, actual customer payment and native mobile share-sheet tests were not performed.** Existing automated admission/payment tests are not substitutes for those physical/provider checks.
4. **Delivery scheduling:** the existing daily retry-worker fallback is not adequate evidence of high-volume delivery guarantees. Confirm frequent retry scheduling/provider capacity before a large sales launch; no plan purchase or scheduler change was made here.
5. **PDF languages:** the existing Helvetica export does not fully support non-Latin names; an embedded multilingual font remains a separate pass-export improvement. Never describe current PDFs as universally multilingual.

## Primary-source design/technical guidance

- [Carbon dashboard guidance](https://carbondesignsystem.com/data-visualization/dashboards/): reduce distracting complexity and favour readable operational information.
- [Supabase user-data management](https://supabase.com/docs/guides/auth/managing-user-data) and [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security): distinguish Auth records from application profiles and keep privileged reads server-side.
- [DENSO QR sizing/quiet-zone guidance](https://www.qrcode.com/en/howto/code.html/index.html): preserve the four-module clear margin. Pass decoration belongs outside the machine-readable symbol.

Ponytail/Headroom kept investigation and implementation focused; no new dependency, schema-wide reorganisation or data cleanup was introduced. The UI/UX skill informed readable labels, progressive disclosure, responsive grids and accessible exact-value alternatives to charts.
