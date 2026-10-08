import { randomUUID } from "node:crypto";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_ACTIONS = {
  registration: "delegate_registration",
  sponsorship: "sponsor_inquiry",
} as const;
const CLOUDFLARE_TEST_SECRETS = new Set([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

type TurnstileResult = {
  success?: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};

function productionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

function allowedTurnstileHosts() {
  return (
    process.env.TURNSTILE_ALLOWED_HOSTNAMES ?? "www.cognitoresources.in.net,cognitoresources.in.net"
  )
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function turnstileConfiguration() {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  const testSecret = CLOUDFLARE_TEST_SECRETS.has(secret);
  const invalidProductionTestSecret = productionRuntime() && testSecret;
  return {
    secret,
    testSecret,
    allowedHosts: allowedTurnstileHosts(),
    missing: !secret || invalidProductionTestSecret ? ["TURNSTILE_SECRET_KEY"] : [],
    invalidProductionTestSecret,
  };
}

/**
 * Turnstile site keys are intentionally public. Returning the configured key
 * from the server gives the registration UI a runtime fallback when a client
 * bundle was built before Vercel injected its VITE_ environment variables.
 * The secret key remains server-only and every token is still verified below.
 */
export function publicTurnstileSiteKey() {
  return (
    process.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? process.env.TURNSTILE_SITE_KEY?.trim() ?? ""
  );
}

async function verifyTurnstileToken(token: string, ip: string, expectedAction: string) {
  const normalizedToken = token.trim();
  if (!normalizedToken || normalizedToken.length > 2048) {
    throw new Error("The security check expired or failed. Please complete it again.");
  }

  const configuration = turnstileConfiguration();
  if (configuration.missing.length) {
    if (configuration.invalidProductionTestSecret) {
      console.error("[Registration] Cloudflare test credentials were rejected in production");
    }
    throw new Error("Registration security is not configured yet. Please try again later.");
  }

  const response = await fetch(TURNSTILE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: configuration.secret,
      response: normalizedToken,
      remoteip: ip === "unknown" ? undefined : ip,
      idempotency_key: randomUUID(),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("The security check could not be verified. Please try again.");
  }

  const result = (await response.json()) as TurnstileResult;
  if (!result.success) {
    console.warn("[Registration] Turnstile rejected a submission", result["error-codes"] ?? []);
    throw new Error("The security check expired or failed. Please complete it again.");
  }

  // Cloudflare's official test pair reports a synthetic action/hostname and is
  // accepted only outside production. Real submissions must match both fields.
  if (!configuration.testSecret) {
    if (!result.hostname || !configuration.allowedHosts.includes(result.hostname.toLowerCase())) {
      throw new Error("The security check was completed for the wrong website.");
    }
    if (result.action !== expectedAction) {
      throw new Error("The security check was completed for the wrong action.");
    }
  }
}

export function verifyRegistrationTurnstile(token: string, ip: string) {
  return verifyTurnstileToken(token, ip, TURNSTILE_ACTIONS.registration);
}

export function verifySponsorTurnstile(token: string, ip: string) {
  return verifyTurnstileToken(token, ip, TURNSTILE_ACTIONS.sponsorship);
}
