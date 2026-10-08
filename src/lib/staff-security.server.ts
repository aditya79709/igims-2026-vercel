import { createHash, createHmac } from "node:crypto";
import {
  getCookie,
  setCookie,
  deleteCookie,
  getRequest,
  setResponseHeaders,
} from "@tanstack/react-start/server";
import { PASS_ORIGIN } from "@/lib/pass-url";
import { trustedStaffPreviewOrigin } from "@/lib/staff-rollout.server";

const cookieName =
  process.env.NODE_ENV === "production" ? "__Host-cerebrexia-staff" : "cerebrexia-staff";
export function staffPrivateHeaders() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      Vary: "Cookie, Origin, Authorization",
    }),
  );
}
export function trustedStaffMutation() {
  const request = getRequest();
  const origin = request.headers.get("origin");
  return (
    !!origin &&
    (origin === PASS_ORIGIN ||
      trustedStaffPreviewOrigin(origin) ||
      (import.meta.env.DEV && origin === new URL(request.url).origin))
  );
}
export function tokenDigest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function staffCookieHash() {
  const token = getCookie(cookieName);
  return token && /^[a-f0-9]{64}$/.test(token) ? tokenDigest(token) : null;
}
export function setStaffCookie(token: string) {
  setCookie(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}
export function clearStaffCookie() {
  // __Host- cookies require Secure even when they are being expired at sign-out.
  deleteCookie(cookieName, {
    path: "/",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "strict",
  });
}
export function staffFingerprint(value: string) {
  const secret = process.env.REGISTRATION_RATE_LIMIT_SECRET ?? "";
  if (secret.length < 32) throw new Error("Team sign-in is not configured.");
  return createHmac("sha256", secret)
    .update("staff-access:v1:" + value)
    .digest("hex");
}
