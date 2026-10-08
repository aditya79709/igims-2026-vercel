# Dark-cloud and navigation preview — 8 September 2026

Local preview only. No deployment, backend, account, payment, registration or festival-data changes.

## Scope

- Replaced the architectural hero backdrop with black storm clouds. Original avatar image, 1080p video, playback fallback, bat choreography and offscreen/reduced-motion safeguards remain intact.
- Scoped navigation refinement: smoked-black glass, restrained 14–22px corner radii, larger title-case system-font labels, crimson active underline, neutral Partner With Us action and separately outlined My Pass action. No additional font downloads.
- Existing scroll compression, navigation destinations, keyboard focus, mobile-menu body lock and close behaviour are preserved.
- New backdrop is 1672×941 WebP, approximately 70 KB; no upscaling. Reuses existing motion layers; no new animation runtime or background video.

## Backup

Before this iteration: `/Users/aditya/Project/cerebrexia-dark-cloud-preview-NdpyFD/` contains the prior liquid-navigation CSS, guardian CSS and GuardianScene component. The prior storm-arch asset remains in the repository.

## Image provenance

Generated using the built-in image-generation tool, following the imagegen skill. Saved project asset: `src/assets/guardian-black-clouds.webp`.

Original: `/Users/aditya/.codex/generated_images/01a05b49-4553-7903-b15a-12a539b884fa/exec-ebdc8e9e-4c43-4d83-baaa-5f1cfaf41be1.png`.

Final prompt:

Use case: stylized-concept. Asset type: wide 16:9 background image for a dark cinematic festival homepage. Create a premium photorealistic black storm-cloud atmosphere, softly billowing charcoal clouds with intricate natural texture framing both sides and the upper corners. Deep near-black negative space through the middle for an existing blue crowned avatar and cream text that will be added separately in HTML. Subtle graphite light catches only some cloud edges; almost monochrome black and charcoal, extremely faint dark crimson undertone at the bottom outer edges. Atmospheric depth, elegant controlled contrast, not a flat fog texture. Dark but cloud shapes must be discernible. Clouds flow organically rather than forming a circular ring. Full-bleed landscape, aim for 2048 by 1152 resolution. No buildings, architecture, arches, rocks, moon, lightning bolts, stars, bats, people, avatar, symbols, text, border, or watermark. Do not generate a website mockup; just the cloud background asset.

## Validation

Passed: TypeScript, targeted ESLint, production build, 31 navigation checks and 14 guardian checks. The build still reports the existing large-chunk advisory. Browser scripts save individual outcomes in `artifacts/liquid-navigation/results.json` and `artifacts/guardian-preview/results.json`. Checks are Chromium viewport emulations, not physical-device or 120-fps certification. No live checkout, email or backend write tests were performed for this presentation-only patch.
