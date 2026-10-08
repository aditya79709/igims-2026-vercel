# Dark homepage and navigation release — 8 September 2026

Production domain: https://www.cognitoresources.in.net/

Existing Vercel project: `published-cerebrexia-2026`, `prj_3mOqSnEuzQeAALw2H8H2k37IrBsc`.

Deployment: `dpl_8zvcJgpbrLcSrM1iXS25HdYf4gkJ`, READY.

URL: https://published-cerebrexia-2026-c2u7t8rif-kradi7970-5870s-projects.vercel.app

Previous production / rollback reference: `dpl_FwRFvhzvNCYy8VsQkHbFNNNcFAN7`.

## Included

Current approved local homepage preview: black-cloud background, original high-quality avatar media with feathered edges, guardian lighting and bat choreography, dark adaptive navigation, and the refined expanded menu with legible labels, dividers, separate actions and responsive layout. See the guardian, liquid-navigation, dark-cloud and menu-panel preview reports for implementation details and backups.

## Release process

- Rebuilt current source; TypeScript passed; all 137 automated tests passed.
- Uploaded source to the existing project using its production environment and a clean Vercel build; did not upload local environment/credential files or generated artifacts. Dry-run audit: 438 files, no checked private/generated-path matches.
- Created the production candidate without switching the custom domain. All 15 read-only browser checks passed on the candidate at 390, 820 and 1440px.
- Promoted that exact deployment. Domain inspection confirmed it resolves to the deployment above.
- All 15 post-publish browser checks passed on the actual domain with no captured JavaScript page errors or horizontal overflow. Post-publish evidence is saved in `artifacts/dark-release/live.json`; candidate evidence in `artifacts/dark-release/candidate.json`.

No backend settings, environment variables, secrets, provider configuration, database schema, customer records or account plans were changed. No real registration, payment, email, refund or staff approval was submitted. Existing large-chunk build advisories remain; these checks are not a physical-device/120-fps guarantee or complete payment/email end-to-end certification.
