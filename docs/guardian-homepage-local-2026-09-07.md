# Guardian homepage — local preview, 7 September 2026

Historical first-iteration notes. The subsequent header, edge blending and bat-motion refinements are documented in `liquid-navigation-local-2026-09-07.md`; that document supersedes the flight timings and changed-file list below. Neither preview has been deployed.

## Status and scope

Local URL: http://127.0.0.1:8083/

Not deployed. Live Vercel site is unchanged. Only the homepage hero presentation changed. Registration, authentication, payment, pass/QR generation, database, email and admin code were not edited.

The existing blue crowned avatar PNG and 1080 × 1080 MP4 are unchanged. Generated architecture is decorative fiction, not a photograph of IGIMS.

## Presentation

- A new gothic storm arch frames the original avatar.
- Restrained blue crown lighting, crimson side light and moving mist.
- 8 bats on phones, 14 on wider viewports follow sampled curved routes, then disappear. Each 20-second cycle has approximately 6 seconds of flight and a 14-second quiet interval.
- Old circular hero frame/halo nodes removed; decorative layers cannot intercept pointer input.
- Dates and content remain sourced from existing festival data.
- Ivory/champagne wordmark; original CTA destinations unchanged.
- CSS transform/opacity and browser Web Animations, without a React per-frame render loop.
- New decorative motion is paused offscreen, in a hidden document, and while the mobile menu or a detected open dialog/preloader covers the scene.
- Reduced-motion visitors see the still avatar without the new animation. Existing video-error poster fallback retained.

## Files

Modified:
- src/components/site/Hero.tsx

Added:
- src/components/motion/GuardianScene.tsx
- src/components/motion/guardian-flight.ts
- src/components/motion/guardian-scene.css
- src/assets/guardian-storm-stage.webp
- tests/guardian-flight.test.ts
- scripts/guardian-preview-browser.mjs

The previous HeroBatFlight component and shared registration animation styles remain unchanged.

## Asset provenance and exact generation prompt

Mode: built-in image generation, one new backdrop, with no edit to the original avatar.

Original generated file:
`/Users/aditya/.codex/generated_images/01a05b49-4553-7903-b15a-12a539b884fa/exec-2000d7d3-49a3-4932-b82e-cd4ec47028dd.png`

Workspace asset:
`/Users/aditya/Project/www.cognitoresources.in.net/Vercel published lova/src/assets/guardian-storm-stage.webp`

The generator returned 1672 × 941 pixels. Converted to WebP at quality 93 without resizing; 184,066 bytes. It is not a 1920-pixel source; no claim of native 1080p for this new background. The existing avatar video remains 1080 × 1080.

Prompt:

> Use case: stylized-concept. Asset type: high-resolution landscape backdrop for a cinematic festival website hero, minimum 1920x1080 if possible, 16:9 composition. Create a sophisticated Batman-inspired dark gothic storm environment WITHOUT Batman, people, characters, bats, logos, lettering or interface. A broad ancient blackened-metal broken pointed arch frames an EMPTY central area where a separate crowned blue avatar will be composited in code. Fragments of tall art-deco/gothic architecture at the far left and far right; monumental but restrained, no religious symbols and no identifiable real building. Rich sculpted storm cloud banks spread across the side thirds. Middle 40% is a smooth quiet deep charcoal opening with subtle cool-blue backlight, not a bright moon or white light. Thin restrained deep-crimson rim lighting on outer architecture/clouds and small aged champagne metallic highlights. Clear material detail in shadows, cinematic photographic realism, handsome contrast, deliberately visible cloud texture, not crushed black or generic gradient fog. Upper and bottom edges feather naturally into near-black #0D0D0F; lower quarter quieter for ivory heading overlay. Straight-on eye-level view, nearly symmetric framing but organic clouds, generous central negative space. This is a reusable background layer, not a finished website mockup. NO text, NO avatar, NO face, NO eyes, NO bats, NO watermarks, NO concentric circles, NO glowing neon rings. All action will be animated separately.

## Verification

- TypeScript: `npx tsc --noEmit` passed.
- Targeted ESLint and Prettier checks passed.
- Full existing/local unit and database test suite: 137 passed, zero failed (includes five new flight geometry tests).
- Production build: `npm run build` passed. Existing large-chunk warning remains; no deployment command was run.
- 14 local browser checks passed at widths 320, 390, 820, 1440 and 1920 pixels: no horizontal overflow, square avatar fits viewport, old hero circles absent, date above stage, heading below face, original 1080p video loads, correct bat count, no interception of clicks, offscreen pause and return.
- Mobile menu open/close and existing Events/Register link navigation passed.
- Reduced motion and deliberately failed video loading both preserve the visible still avatar.
- Screenshots reviewed on phone, tablet and desktop.
- Test evidence: `artifacts/guardian-preview/results.json`; screenshots in that directory.
- Browser route tests wait for committed route content, not only URL changes.
- No real account login, payment, registration, QR, email or live database mutation was performed.
- This is responsive browser emulation, not a physical-phone frame-rate certification. 120fps / zero lag on every device is not claimed. Full live production performance audit remains separate from this visual preview.

## Revert reference

Pre-change files are saved in:
`/Users/aditya/Project/cerebrexia-guardian-backup-MX6YAG/`

Hero.tsx there is the exact pre-preview component. To revert, restore only that component after checking for any subsequent overlapping user edits. Newly added guardian files can then be removed or retained unused. Do not reset the rest of the repository or touch live deployment settings.

A first screenshot test used a URL-encoded output path; its two generated screenshots were moved into `first-test-screenshots` in the backup, so no user files were deleted.
