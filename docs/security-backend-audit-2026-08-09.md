# CEREBREXIA backend and security audit

Date: 9 August 2026  
Scope: existing TanStack Start application, Supabase schema/RLS, Google authentication, registration and coupon pricing, Razorpay integration, confirmation outbox, QR/pass verification, profile, sponsor enquiries, accommodation, and organiser operations.

## Outcome

The production build passes 71 regression tests, TypeScript validation, the Vite/Nitro production build, ESLint with zero errors, an npm production dependency audit with zero known vulnerabilities, and a tracked-source secret scan with zero matches. Supabase's security advisor reports zero errors after the profile policy fix. Its one remaining generic password-protection warning is non-applicable because the unused Email/Password provider was disabled and Google is the only enabled application sign-in method.

No real payment, registration, email, WhatsApp message, refund, or destructive admin action was used during validation.

## Fixed findings

| Severity | Finding | Resolution |
| --- | --- | --- |
| Critical | Supabase's `profiles_insert_own` RLS policy referenced editable `user_metadata`. | Profile writes now run only inside the authenticated server function through the service role. Browser insert/update/delete grants and policies were removed; owner-scoped reads remain. |
| High | Parallel organiser login requests could race the read-then-upsert throttle. | Added a service-role-only, row-locked atomic login-attempt RPC that fails closed. |
| High | Parallel new registration requests with separate intent IDs could bypass the read-then-count throttle. | Added a service-role-only, row-locked atomic registration-attempt RPC. Idempotent retries for the same intent remain unaffected. |
| High | `nanoid` 3.3.16 was affected by a known production dependency advisory. | Locked the transitive dependency to 3.3.18. |
| Medium | DOMPurify 3.4.12 was affected by a known advisory through the PDF dependency tree. | Locked the transitive dependency to 3.4.13. |
| Medium | Public QR verification returned the delegate's name, institution and event list to anyone possessing the URL. | Public verification now returns only status, Delegate ID, registration type, Delegate Pass inclusion and edition. Full details remain in the authenticated Profile and organiser dashboard. |
| Medium | The Razorpay webhook accepted an unbounded/chunked request body. | Enforced JSON content type, a streamed 1 MiB maximum, strict UTF-8 decoding and clear 400/413/415 responses before signature processing. |
| Medium | Failed Razorpay API response bodies were copied into logs. | Provider payload bodies are no longer logged; only a safe provider status is recorded. |
| Medium | The organiser dashboard could permanently delete paid, demo-confirmed or refunded financial records. | Permanent deletion is now limited, server-side and race-safely, to pending/failed drafts. Confirmed/refunded records are retained for reconciliation and audit. |
| Medium | Registration list queries lacked global created/status ordering indexes. | Added created-at and payment-status/created-at indexes. |
| Low | The catastrophic error page's inline `onclick` was blocked by the site's own CSP. | Replaced it with a script-free reload link. |
| Low | OAuth callback errors displayed raw provider descriptions. | Mapped errors to controlled user-facing messages. |
| Low | Supabase Email/Password authentication was enabled even though the application is Google-only. | Disabled the Email provider. This removes password sign-up/login and makes the Pro-only leaked-password feature irrelevant to the application's auth surface. |
| Low | Several defense-in-depth response headers and request correlation were absent. | Added production HSTS, CORP, Origin-Agent-Cluster, cross-domain policy denial and a per-response request ID. |

## Controls verified

- Google access tokens are verified server-side and Google membership is taken from trusted `app_metadata`.
- Redirect return paths are allowlisted and cross-origin/protocol-relative values are rejected.
- CSRF middleware protects server functions; organiser writes additionally require same-origin checks and a valid server session.
- Admin cookies are HttpOnly, Strict SameSite, Secure in production, idle-limited and credential-versioned.
- Admin recovery uses HMAC-only OTP/reset artifacts, bounded attempts, expiration and one-time consumption.
- Supabase service credentials, Razorpay secrets, Resend credentials, coupon HMAC secrets and Turnstile secrets remain server-only.
- Registration prices and event snapshots are recalculated from the canonical server catalogue.
- Multiple passes use separate UUID booking intents and unique database constraints.
- Managed coupon codes are HMAC-stored; preview is read-only; reservation and 100% confirmation are atomic and idempotent.
- Demo coupon activation remains environment-gated, account-allowlisted and explicitly non-admission.
- Razorpay checkout signatures and webhooks are HMAC-verified; captured/refunded status is fetched again server-to-server before mutation.
- Webhook replay handling uses unique event/payload hashes, processing tokens and stale-job recovery.
- QR payloads contain only random UUID capability references and become invalid when payment status is not active.
- Notification jobs use stable dedupe keys, row-locked claiming, retries and delivery status; email failure does not roll back a valid registration.
- Sponsor enquiries are validated, Turnstile-protected, atomic-rate-limited and private under forced RLS.
- Confirmation emails and organiser recipients use server environment configuration; no personal admin address is hard-coded as a secret.

## Validation performed

- 71 Node regression tests: pass.
- TypeScript `--noEmit`: pass.
- Production Vite/Nitro build: pass.
- ESLint: zero errors; six pre-existing Fast Refresh development warnings in shared UI helper modules.
- `npm audit --omit=dev`: zero known vulnerabilities.
- Tracked-source secret-pattern scan: zero matches.
- Local HTTP route checks: home, registration, events, partnership, accommodation and private organiser route returned successfully.
- Interactive registration builder: mobile confirmation lock/edit flow, event add, live price update from ₹1,199 to ₹1,398, review step, coupon control, terms controls and live ticket preview verified without submitting.
- Responsive checks: 390×844 mobile, 820×1180 tablet and 1440×900 desktop; no horizontal page overflow or broken images found on tested routes.
- Homepage background video reached ready state and autoplayed in the mobile check.
- Browser console: no warnings or errors during the tested local flows.
- Private organiser route exposed no registration data when configuration/session was unavailable.
- Production custom-domain smoke test: main public routes returned 200; `/cerebrexia-ops` showed the password gate; retired `/admin` and `/magic` returned 404; invalid webhook content returned 415 before database processing.
- Production responses included CSP, HSTS and request IDs; Profile and organiser routes were private/no-store.
- Live visual check found no broken images, horizontal overflow or browser console warnings/errors.

## Intentionally not exercised

- A real Razorpay charge, refund, provider webhook or banking flow.
- A real Resend email or external message.
- Cloudflare CAPTCHA completion.
- A production registration, coupon redemption, admin approval or record deletion.
- Penetration testing against Supabase, Vercel, Razorpay, Resend, Google or Cloudflare infrastructure.

These exclusions avoid side effects and charges. The server contracts, signatures, idempotency and failure branches are covered by regression tests and static review.

## Residual engineering notes

- The organiser dashboard currently retrieves a bounded set of recent registrations and sponsor enquiries before client-side filtering. This is appropriate for the current event scale, but should move to cursor-based server pagination before the data set approaches several thousand records.
- The framework requires inline hydration scripts, so the CSP retains `script-src 'unsafe-inline'`. Attribute scripts remain disabled, and the rest of the policy is allowlisted. A future framework nonce integration can remove this residual allowance.
- Vercel reports a non-blocking large-client-chunk warning. The PDF generator is already loaded on demand, but further route/vendor splitting would improve first-load performance on slow mobile networks.
- The Supabase CLI is not authenticated on this Mac. The two reviewed additive migrations were therefore applied through the already authenticated Supabase dashboard and are retained in the repository as idempotent migration files.
