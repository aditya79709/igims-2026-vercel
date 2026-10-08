# CEREBREXIA imagery release — 1 October 2026

## Scope

Refresh the website’s supporting imagery around its existing dark royal, red-and-gold avatar. Preserve participant data, fees, event IDs, artist names, sponsor evidence, genuine festival photographs and checkout/authentication behaviour.

- A new near-black theatre-curtain background frames the homepage avatar and registration header.
- “Three Days, Six Worlds” uses subject-specific imagery. Cultural and Pronites cards use real 2025 archive photographs and are labelled accordingly.
- Six homepage event highlights have individually selected artwork: Abhinay, Agora, Antakshari, Aripan, Athletics and Cine Seminar. Existing event artwork is delivered in responsive WebP variants, not represented as newly photographed events.
- Pronites and partnership mastheads use genuine 2025 stage-production photographs; expected 2026 artists are not given fabricated portraits.
- Accommodation retains clearly illustrative room/campus imagery and existing availability qualifications.
- Other public mastheads receive restrained atmospheric imagery. QR, forms and administrative working areas remain unobscured.

No database migration, production configuration change or new motion loop is part of this imagery refresh. The release also contains the previously requested local opening, My Pass and operations-interface improvements.

The latest opening refinement centres the avatar in both portrait and landscape viewports, aligns the fiery reveal/shards with that centre, removes the invitation and extra marketing sentence, and retains the institution, CEREBREXIA and festival dates. The progress label now reads “Glimpse of the World.” Skip, Escape, reduced-motion and fail-open handling remain intact.

Vercel rejected the first candidate because the previously locked TanStack Start version was affected by [GHSA-qx66-fv34-fjm8](https://github.com/TanStack/router/security/advisories/GHSA-qx66-fv34-fjm8). The security bypass was not used. This release updates React Start to the patched version 1.168.60 and aligns React Router (1.170.41) and Router Plugin (1.168.42) with its dependency versions. The patched server-core version is 1.169.39. Application business logic and production environment settings are unchanged.

## Generated background

Generation mode: built-in image generation. One supporting landscape artwork was generated; the avatar itself was not regenerated.

Editable source: `src/assets/cerebrexia-royal-veil-source.png`.

Delivery copies: `src/assets/festival-imagery/royal-veil-960.webp` and `royal-veil-1672.webp`.

Prompt:

> Use case: stylized-concept. Asset type: full-width atmospheric background for an existing premium Indian medical-college cultural festival website, CEREBREXIA. Primary request: create a refined dark royal stage atmosphere that frames an existing centred red-and-gold crowned avatar without competing with it. Wide landscape, cinematic high detail, 16:9 composition. Realistically rendered folds of near-black silk and smoky charcoal velour flow gently along the outer edges like an open theatre curtain; the broad central 60 percent is mostly dark, uncluttered negative space for the avatar and typography. Very restrained deep wine-red illumination within the material, delicate antique-gold rim light along a few folds, no big fiery bright patches. Rich tactile fabric, beautifully layered depth, subtle soft haze, fine filmic texture. Near black dominates, burgundy is secondary, antique gold is minimal. Make it visibly crafted and elegant, not a flat gradient and not a fantasy-game poster. All four borders ease towards charcoal black so it blends into a dark website. No people, no faces, no avatar, no crown, no bats, no buildings, no text, no letters, no logos, no watermark, no UI, no circles, no geometric frame, no blue neon. Intended as a supporting still-image background, readable behind off-white headings.

## Image delivery

`scripts/optimise-festival-imagery.py` creates responsive delivery files without overwriting originals. WebP quality is 90. Files are resized without upscaling, and their responsive descriptors reflect actual delivered widths. Smaller 480-pixel copies are available for cards; the atmospheric background has 960- and 1672-pixel copies. Existing avatar artwork is untouched.

## Verification

- Local responsive readiness: 30/30 checks passed.
- Local opening behaviour: 10/10 checks passed, including Skip, Escape, reduced motion and fail-open behaviour.
- Imagery inspection: home, events, Pronites, accommodation, schedule and registration at 390, 820 and 1440 pixels; no horizontal overflow, broken loaded images, failed image/script/stylesheet responses or page errors in those checks.
- Local production build and automated suite are re-run before deployment. Deployment-specific results are recorded below after verification.

Final local suite: 194/194 passed. Opening checks: 10/10 passed, now including exact portrait centring and text/Skip separation in all six viewports. The Node 24 production build also passed. Dependency audit reports zero known vulnerabilities. A heuristic scan of 90 public build files found no recognised private-key/token patterns or service-role JWTs; this is not an exhaustive credential or penetration test.

Strix successfully reconnected and validated a source-only archive excluding environment files, credentials, attendee exports and backups (upload `74b33b80-9576-4f97-8f39-01cd8841648f`, SHA-256 `1fa6970eabf314f7febce0788bd7a99a3fdee3dc77688bd56a38a2377288e335`). Scan creation failed with HTTP 402 because there were insufficient credits; Strix quoted 45 credits ($45). No scan ran and no credits were purchased. The user explicitly approved publication after the available checks, without Strix. Do not describe this release as Strix-cleared or vulnerability-free.

These checks do not certify a real payment, a new OAuth sign-in, a physical-phone camera scan or sustained 120-FPS performance. No real attendee record, entry or payment was created for release testing.

## Deployment record

Pre-release production deployment retained for rollback:

- ID: `dpl_ALCbqTJBmnQLVtr2cAihgDeFL9cX`
- URL: `https://published-cerebrexia-2026-9ln4gbuet-kradi7970-5870s-projects.vercel.app`

Deploy using Vercel’s existing production-managed environment, first with `--prod --skip-domain`. Verify the resulting candidate before promoting that exact deployment to `www.cognitoresources.in.net`.

Tested candidate:

- ID: `dpl_8551tNpSK8KisfzpHPADfQAYVNGi`
- URL: `https://published-cerebrexia-2026-7nbko190f-kradi7970-5870s-projects.vercel.app`
- Cloud clean install and Node 24 build passed; npm reported zero known vulnerabilities.
- 21 responsive page checks passed (seven public pages at 390, 820 and 1440 pixels): no observed horizontal overflow, broken loaded images, failed image/script/stylesheet responses or JavaScript page errors.
- Six scanner/My Pass checks passed: anonymous access remains denied, private/camera-policy headers are present, and development-only pass previews are disabled in production.
- Normal-motion opening checks passed at 390 and 1440 pixels: exact centre, new label, concise copy, progress updates and working Skip.
- Fourteen public pages returned 200 with `nosniff`; five private-file probes returned 404; an unauthenticated notification-worker request returned 401.
- Thirty loaded production JavaScript files were checked for recognised private-key/API-token patterns and service-role JWTs; none were found. This is a limited heuristic, not proof that every secret or vulnerability is absent.

One native Node HTTP-check attempt timed out during TLS; the checks subsequently passed through the real-browser request context. One candidate-upload authorization attempt failed before upload and succeeded on a retry. Neither failed attempt changed the custom domain. Earlier candidates were rejected for the vulnerable framework and a missing Linux optional dependency in the lockfile; both were corrected without bypassing safeguards. The dependency lock was re-generated and clean-install validated before the final build.

Live-domain promotion completed. Vercel inspection of `www.cognitoresources.in.net` confirms deployment `dpl_8551tNpSK8KisfzpHPADfQAYVNGi` is Ready. All six live scanner/My Pass checks passed. Home and events were also checked on the custom domain at 390 and 1440 pixels: no observed overflow, broken loaded images, failed image/script/stylesheet responses or page errors.

## Requested Strix remediation skill

The `fix-security-vulnerabilities-with-strix` skill was read and followed for triage. It requires validated findings from a completed scan before patching and retesting them. No CEREBREXIA scans or findings are currently available in the connected Strix organisation, and no local Strix report was found. A fresh credit-balance check returned 0 credits; the previously quoted scan requires 45 credits ($45). No payment was authorised or made, and no new scan was launched. The unreferenced source upload was deleted from Strix after the definitive insufficient-credit rejection; the local source archive and repository remain intact.

The dependency update and available automated/read-only checks described above are not a substitute for a completed Strix assessment. Security assessment remains incomplete until a scan is funded and completed, or a completed Strix report is supplied for remediation. Do not interpret the empty findings list as a clean security report.
