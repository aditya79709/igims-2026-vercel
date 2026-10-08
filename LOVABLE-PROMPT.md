# Exact CEREBREXIA source-preserving handoff prompt

Paste the following into the existing CEREBREXIA Lovable project after confirming that its connected repository contains the supplied source. Do not assume a new Lovable project can import this archive or an arbitrary existing repository.

---

You are working on my existing CEREBREXIA 2026 website for IGIMS Patna.

Reference website: https://www.cognitoresources.in.net/

The supplied CEREBREXIA source project is the implementation authority. The public website is a visual reference, not enough information to reconstruct private backend behaviour or customer data. Use the actual supplied source; do not generate a replacement from screenshots.

## Objective

Deliver the same website as one cohesive, locally runnable and Vercel-deployable frontend and backend project. Preserve all existing content, design, routes, assets, interactions and data semantics. This is a transfer and reproducibility task, not a redesign or feature-development task.

## Preserve the existing stack

Keep the supplied package.json and package-lock.json, including the pinned versions and overrides. The existing stack is React 19, TypeScript, TanStack Start and Router, Tailwind CSS 4, Vite, and Nitro with the Vercel preset. The project already uses Supabase, Razorpay, Cloudflare Turnstile, Resend/Svix, Three.js, Thinking Orbs, QRCode, jsPDF and ZXing. Do not replace it with a client-only app, a different framework, Lovable Cloud, a different database, or mock APIs.

The backend includes TanStack server functions in src/lib, src/server.ts, the API routes, and Supabase migrations and policies. Retain these together with the frontend.

## Preserve every route and experience

Retain these routes and their current access controls:

- /, /events, /register, /profile, /pronites, /accommodation, /schedule and /partner-with-us.
- /auth/callback and /pass/$token.
- /cerebrexia-ops and /team/scanner, including the /staff/scanner legacy alias.
- /privacy-policy, /refund-policy, /terms and /code-of-conduct.
- /api/razorpay-webhook, /api/email-webhook and /api/notification-worker.

Retain all additional routes and server functions present in the source. Preserve query parameters, anchor navigation, development-only previews, redirects, mobile layouts, keyboard interactions, loading states, error states and recovery actions. Development previews must not become public access to protected accounts or organiser data.

## Exact visual and content fidelity

Preserve the CEREBREXIA wordmark, original avatar, animated video variants, opening sequence, countdown, backgrounds, imagery, fonts, colours, spacing and responsive breakpoints. Keep all files in src/assets and public byte-for-byte. Retain existing external font and media URLs unchanged. Do not recolour, regenerate, recompress or substitute images, videos or fonts.

Preserve all existing copy, event names, prices, dates, catalogues, pass labels and legal pages. Use source values, not values invented from this prompt. Do not add slogans, testimonials, example attendees, replacement event images or new features.

## Exact functional fidelity

Preserve Google sign-in and callback/session handling; account profiles; registration validation and consent; the event basket and its registration synchronization; delegate and event product choices; group rosters; accommodation and sponsorship enquiries; and their existing persistence.

Preserve server-calculated prices, coupon HMAC and reservation rules, payment order creation, payment verification, webhook signatures, idempotency, refunds and notification delivery/retries. A redirect or client success message must never be treated as verified payment.

Preserve My Pass selection, show-all behaviour, QR interaction, PDF downloads and sharing. Keep QR tokens opaque, person-specific and server-verified. Preserve separate event/day entitlements, repeat-scan protection, gate assignments, team permissions, group-participant issuance and organiser history. Do not embed private personal details in QR payloads or bypass admission feature flags.

Preserve organiser authentication, dashboard metrics, coupons, records, audit presentation, pagination, exports, team management, security boundaries and loading/error feedback. Preserve the difference between sign-ins, accounts, bookings, paid registrations and entries; do not invent analytics or change field meanings.

## Data and credentials

The archive contains application source and schema migrations, not a copy of private production database rows, passwords or provider configuration. To retain existing customer data, use the existing authorised Supabase project with credentials provided privately through environment configuration. Do not create an empty database and describe it as a preserved copy of the original data.

Do not delete, reset, reseed, migrate, rename or overwrite production tables, records, auth users, storage objects, coupons, pass tokens or payment references. Do not apply historical migrations to the existing database without checking migration history and obtaining approval. If an independent database copy is required, stop and request an authorised backup/restore plan.

Use placeholders only in .env.example. Never expose service-role keys, passwords, HMAC secrets, payment secrets, webhook secrets or database credentials in source, chat, browser bundles, QR codes or documentation. Only the existing intended public configuration belongs in VITE_ variables. Keep server-only configuration server-side. Preserve stable existing signing/HMAC secrets when connecting to existing records.

Do not guess missing credentials or provider settings. Report the exact missing variable or configuration step without fabricating success.

## Delivery and verification

Keep a standard project layout with src, public, supabase/migrations, tests, scripts, package manifests, configuration and README instructions. Retain the original README and use HANDOFF-README.md for transfer/setup guidance. No Docker rewrite is required for the existing Vercel deployment.

Verify asset/source checksums using SOURCE-CHECKSUMS.json. Run npm ci, TypeScript checking, npm test and npm run build. Separately compare the current site and the supplied copy at phone, tablet and laptop sizes, including navigation, opening, event selection and pass interactions.

Provider-backed sign-in, real payment/webhook handling and real-phone QR admission require configured services and approved test identities. Report these as unverified until actually tested; do not claim that a build or synthetic test proves all live integrations work.

If you discover an issue, report it before changing behaviour. Do not quietly redesign or fix unrelated functionality under this exact-copy task. Do not publish, change DNS, send real emails, take payments, write to production data or replace the live deployment without my separate approval.

Finish with the source project, setup/deployment instructions, checks actually performed, any missing configuration, and a precise list of differences. The intended runtime-source and asset difference is zero.
