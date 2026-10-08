# CEREBREXIA source handoff

## What this is

A source-preserving copy of the frontend, backend, assets and schema for https://www.cognitoresources.in.net/. This is not a new design or a generated approximation.

The reference production deployment was inspected on 7 October 2026:

- Deployment ID: `dpl_4gMdYkdtGGTrpVaWChxcRZwFuaHo`
- Production URL: https://published-cerebrexia-2026-h6t47ypl6-kradi7970-5870s-projects.vercel.app
- Custom domain: https://www.cognitoresources.in.net/
- All 797 regular files in its recorded upload manifest matched the local source before packaging. One additional manifest entry was an empty `src/server` directory; the actual backend entry is `src/server.ts`.

Original runtime source, media, package manifests, deployment configuration and migrations are unchanged. The original README is retained. Additional test/operational scripts that were excluded from the Vercel upload are included so the source handoff is complete; these do not change the runtime website. Handoff documentation and checksums are additional files, not application features.

Passwords, local environment files, Vercel account bindings, build outputs, dependency directories, private test credentials, database exports and recovery keys are excluded. There are no production customer records in this archive.

## Project layout

```text
src/
  routes/                 Pages, callbacks and webhook/worker routes
  components/             Public site, registration, passes and organiser UI
  lib/                    Server functions, validation and service integration
  assets/                 Original bundled images and other assets
  server.ts               Existing SSR/server entry
public/                   Original media, downloadable guide and public assets
supabase/migrations/      Existing database schema and policy migration history
tests/                    Existing automated tests
scripts/                  Existing verification and operational tools
README.md                 Original project documentation
.env.example              Original placeholder environment template
vite.config.ts            Existing TanStack/Nitro Vercel configuration
vercel.json               Existing build and notification-worker schedule
LOVABLE-PROMPT.md          Copy-and-paste exact-preservation prompt
SOURCE-CHECKSUMS.json      SHA-256 file integrity manifest
HANDOFF-VERIFY.mjs         Offline archive integrity checker
```

Google font references and other external service URLs remain as originally implemented. Their remotely served content is not embedded into the archive. This is not an offline-only copy.

## Local setup

Use Node.js 24 LTS and npm. The handoff verification report records the actual host version used for its checks.

1. Extract the archive into a new directory, leaving the current website project untouched.
2. Run `node HANDOFF-VERIFY.mjs` from the extracted project root.
3. Run `npm ci` to install the locked dependencies.
4. Copy `.env.example` to `.env.local` and fill in configuration privately. Do not paste secrets into Lovable chat or commit this file.
5. Run `npm run dev -- --host 127.0.0.1 --port 8083` and open http://127.0.0.1:8083/.

At minimum, set `VITE_SUPABASE_URL` to a valid project HTTPS URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to its matching public key before opening pages. The existing root loader needs that configuration; leaving it blank produces the original error page. Without provider configuration, the site can be built, but page loading, sign-in, registration persistence, payment and organiser actions cannot operate as the live site does. Their failure/configuration states are not evidence of a successful backend transfer.

## Preserve the existing database and provider settings

To retain all actual records, connect the application to the existing authorised Supabase project. This does not export or duplicate those records. Confirm both browser and server Supabase URLs refer to the intended project and use the respective public and server-only keys. Never put service-role credentials in `VITE_` variables.

Do not reset, reseed or reapply migration history to an already configured production database. Check existing migrations and policies before making any schema change. An independent database requires a separately authorised backup/restore process covering records, auth users, storage and external provider configuration. Migrations alone do not reproduce production customer data.

Preserve the existing server secrets privately when using existing data, especially coupon hashing and session/signing configuration. Do not rotate them casually. Keep OAuth redirects, allowed origins, payment mode, webhook secrets, verified email domains and support addresses aligned with the intended preview or production hostname.

In addition to `.env.example`, the existing team rollout code reads these server-only settings:

```dotenv
# Set privately to the existing approved configuration, not blindly to true.
STAFF_CHECKIN_ENABLED=false
STAFF_GROUP_PASSES_ENABLED=false
STAFF_CHECKIN_TEST_MODE=false
STAFF_CHECKIN_TEST_USERNAME=
STAFF_GROUP_TEST_DELEGATE=
```

Despite the legacy `STAFF_` variable names, the public route is `/team/scanner`. Preserve those names and the legacy `/staff/scanner` behaviour. The source remains the authority for other settings and guards. Do not enable controlled entry recording merely to make a preview look functional.

## Verification commands

```sh
node HANDOFF-VERIFY.mjs
npx tsc --noEmit
npm test
npm run build
```

The unit suite uses synthetic test records and local isolated test databases. It is not proof of successful Google OAuth, live payments, webhook delivery, production data permissions or real-camera QR scans.

Fresh-install checks for this handoff passed installation, TypeScript checking, the production build and file integrity verification. The existing unit suite passed 202 of 203 tests. Its one failure is the source-text assertion in `tests/registration-notifications.test.ts` at line 905, which still expects the confidential-field filter inline in the organiser route. That filtering now resides in `src/components/admin/audit-presentation.ts`, whose direct tests pass. The original test and application code are preserved, not silently rewritten to obtain a green result.

Use `npm run dev` for local page previews. Plain `vite preview` was also tried, but its default TanStack preview lookup requests `dist/server/server.js`, which the pinned Vercel build does not emit. Do not present that command as a verified production-server runner. Deploy the generated Vercel output on Vercel; a standalone Node server target needs a separate compatibility change and approval.

Some historical browser/preservation scripts rely on local snapshots, saved QA credentials, an installed Chrome binary or an external local PostgreSQL runtime. These private artifacts and machine paths are not part of this handoff. Read a script before running it and configure its prerequisites. In particular, `prepare-checkin-test.mjs`, hosted check-in tests and backup/recovery scripts are operational tools, not required installation steps. They may write test records or create sensitive exports if supplied access. Do not execute them against production as part of an automatic setup.

See the original README and docs/production-readiness.md for the application's existing behaviour and readiness caveats. Existing issues are not silently changed by this handoff.

## Vercel deployment

Deployment is a separate, explicitly approved action. No deployment was changed while creating this package.

When authorised:

1. Create/select the intended private Vercel project without overwriting another project accidentally. Use Node.js 24 LTS.
2. Retain the supplied `vite.config.ts` and `vercel.json`, with `npm ci` and `npm run build`. The Vercel preset produces the server and static deployment output.
3. Configure environment values in the project for the correct environment, keeping private keys server-only.
4. Configure Supabase/Google redirect URLs and Turnstile hosts for the candidate domain. Preserve canonical pass URL behaviour from the source.
5. Configure Razorpay and Resend webhook endpoints with the existing signature validation and matching secrets. Do not replace verified payment with a client-side success flag.
6. Preserve the authenticated `/api/notification-worker` schedule and its `CRON_SECRET`. Confirm the existing cron setup fits the selected plan and delivery needs; this handoff does not change its daily schedule.
7. Deploy a candidate preview, test it with approved test identities and provider sandbox configuration, and promote only after approval. Changing to a new production hostname also requires coordinated QR links, OAuth, callbacks, webhooks and canonical-origin settings.

Do not advertise the application as fully configured before those external services are verified. No Docker setup has been added because the existing backend targets Vercel's Node runtime; another hosting target needs an explicit compatibility review.

## Use with Lovable

Use LOVABLE-PROMPT.md in the original linked Lovable project. Lovable documents that a new project cannot import an arbitrary existing GitHub repository, while edits on an already linked repository's synced branch can flow back into that project. See https://docs.lovable.dev/integrations/github.

Do not assume attaching a large ZIP to chat imports a complete runnable project. The archive is an independent source deliverable. Confirm the source is actually accessible in the existing project before asking Lovable to work on it. Preserve published Git history and avoid force pushes or destructive synchronization.

The existing media includes files larger than 10 MB. Lovable documents limits on editing those files in its editor, so retain their bytes through the existing linked source workflow. Do not compress, regenerate or move them to another host merely to bypass a limit under an exact-copy request.

## Integrity and evidence

SOURCE-CHECKSUMS.json identifies every packaged source/document file except the manifest itself and the post-build CHECKS.json report. HANDOFF-VERIFY.mjs verifies those bytes and confirms that known private/local paths are absent. CHECKS.json records the checks actually run on the extracted project. Neither is a claim of an exhaustive security audit.

No live site, production database, provider account, DNS or payment setting is changed by extracting or verifying this archive.
