# Expanded menu refinement — local only

The supplied screenshot showed the expanded navigation on the registration page. This update changes that panel only; the desktop bar, registration builder, hero and backend remain unchanged.

- Single-column navigation with larger, explicitly off-white system-font labels and fine separators.
- Existing Instrument Serif for the panel heading; no new font downloads.
- Tablet: navigation and account/partnership actions in separate columns. Phone: stacked layout.
- Content-sized panel with a viewport-limited scroll area; no oversized empty bottom region.
- Contained Schedule status badge, restrained action cards, sentence-case registration button.
- Removed decorative avatar watermark and action-card numbering; all destinations and handlers preserved.
- Reduced-motion users now see menu rows immediately, without the inherited delayed entrance.

Backup: `/Users/aditya/Project/cerebrexia-menu-panel-preview-7Vvtgr/` (Navbar.tsx and liquid-navigation.css).

Checks: TypeScript and targeted ESLint; 31 existing navigation checks; additional registration/home panel checks at 320, 390, 640, 820 and 1024px, including text contrast/size, clipping, Schedule badge, Pronites expansion, Escape and focus restoration. Screenshots and outcomes: `artifacts/menu-panel-preview/`. Local production build only; no deployment or backend writes. Viewport emulation is not a physical-device performance guarantee.
