# Liquid navigation and Guardian refinements — local only

Local preview: http://127.0.0.1:8083/

This is the second local Guardian iteration, responding to the 18:05 screenshot. Not deployed to Vercel. Live production has not been changed.

## What changed

- Extended the existing storm backdrop behind the header; removed the separate header background and its lower divider.
- Added a narrow alpha feather to the rectangular avatar media boundary. The face and crown are not blurred, redrawn or recompressed. Original PNG and 1080 × 1080 video are unchanged.
- Replaced the matched-row bat routes with individually varied, continuous splines, banked turns, staggered launches and depth scaling.
- Divided the existing bat silhouette into independently hinged wings and a stable body; no whole-sprite flattening. These are lightweight stylised silhouettes, not a new rendered 3D bat video.
- Updated the cycle to 24 seconds, approximately 8.64 seconds of flight per bat with staggered departures and a quiet interval. Mobile has 8 bats; wider layouts have 14. Existing offscreen, dialog, hidden-document and reduced-motion gating remains.
- New glass header uses background blur, layered edge reflections and restrained highlights. It samples the actual content underneath, compacts on downward scroll, and expands on upward scroll. No cursor-following spotlight or continuous shimmer.
- Moved the named page-transition boundary from the outer header to the glass surface: in the tested browser the outer boundary prevented the child blur from sampling the underlying page. Kept the existing navigation transition name.
- Mobile navigation opens as a bounded, scrollable frosted panel with clearer type, accessible tap targets, Escape-to-close, restored focus and body-scroll locking.
- CSS fallbacks support reduced motion, higher contrast, reduced transparency and browsers without backdrop filtering. This is a web interpretation of Liquid Glass, not Apple's native optical renderer.

## Scope

Edited Navbar.tsx, GuardianScene.tsx, guardian-flight.ts, guardian-scene.css and guardian-flight.test.ts. Added liquid-navigation.css and liquid-navigation-browser.mjs. Updated local preview documentation only otherwise.

The navigation treatment is global, but registration forms, data, prices, authentication, payment handling, pass generation, QR verification, database, admin and email logic were not edited. No live account, payment, registration or email was submitted by the tests.

## Verification

- TypeScript and targeted ESLint passed.
- Automated unit/database suite: 137 passed, zero failed.
- Guardian browser checks: 14 passed (avatar/video loading, layout, route links, motion pauses, reduced motion and failed-video poster fallback).
- Liquid-navigation browser checks: 31 passed, covering 320, 360, 390, 768, 820, 844, 1024, 1280, 1366, 1440 and 1920 pixel widths, including landscape 844 × 390.
- Checked expanded/compact/expanded-again header geometry, no control overlap, clipped controls, mobile-menu bounds and scrolling, keyboard Escape/focus restoration, Pronites dropdown/hash link, home-brand link, and opaque high-contrast fallback.
- Production build succeeds locally; the pre-existing large-chunk warning remains. No deployment command was run.
- Test outputs: artifacts/liquid-navigation/results.json and artifacts/guardian-preview/results.json. Screenshots in those directories were visually inspected.
- Browser checks use Chrome with responsive/touch emulation. WebKit is not installed locally; physical iPhone/Safari and 120Hz frame-rate certification have not been performed. This is not a claim of guaranteed zero lag on every device.

## References

- [Apple: Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) — content-informed translucent materials, highlights, adaptable navigation and legibility.
- [MDN: backdrop-filter and backdrop roots](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter) — browser material behaviour and fallback considerations.

## Reversible snapshot

Before this iteration, copies of the edited source and test files were saved in:

`/Users/aditya/Project/cerebrexia-liquid-preview-backup-cUwC3D/`

Use those copies to revert only this iteration if requested, first checking for subsequent overlapping edits. The previous original pre-Guardian backup remains separate at `/Users/aditya/Project/cerebrexia-guardian-backup-MX6YAG/`. Do not reset the whole repository or alter production.
