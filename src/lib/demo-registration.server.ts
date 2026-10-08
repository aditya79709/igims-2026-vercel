import { createHash, timingSafeEqual } from "node:crypto";

type DemoCouponEvaluation =
  | { requested: false; eligible: false; promoCode: null }
  | { requested: true; eligible: boolean; promoCode: string | null };

function normalizedCoupon(value: string) {
  return value.trim().toUpperCase();
}

function constantTimeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

/** Prevents an admin-managed code from colliding with the server-only demo code. */
export function isReservedDemoCouponCode(suppliedCoupon: string) {
  const supplied = normalizedCoupon(suppliedCoupon);
  const configuredCoupon = normalizedCoupon(process.env.DEMO_ZERO_COUPON_CODE ?? "");
  return Boolean(supplied && configuredCoupon && constantTimeEqual(supplied, configuredCoupon));
}

/**
 * Reads the deliberately small, server-only demo configuration surface.
 * The allowlist comparison is exact after normalizing email casing.
 */
export function evaluateDemoCoupon(
  suppliedCoupon: string | undefined,
  verifiedGoogleEmail: string,
): DemoCouponEvaluation {
  const supplied = normalizedCoupon(suppliedCoupon ?? "");
  if (!supplied) return { requested: false, eligible: false, promoCode: null };

  const enabled = process.env.DEMO_COUPON_ENABLED === "true";
  const configuredCoupon = normalizedCoupon(process.env.DEMO_ZERO_COUPON_CODE ?? "");
  const allowedEmails = new Set(
    (process.env.DEMO_TEST_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const normalizedEmail = verifiedGoogleEmail.trim().toLowerCase();
  const configurationIsComplete = configuredCoupon.length > 0 && allowedEmails.size > 0;
  const codeMatches = constantTimeEqual(supplied, configuredCoupon);

  return {
    requested: true,
    eligible:
      enabled && configurationIsComplete && codeMatches && allowedEmails.has(normalizedEmail),
    promoCode: enabled && configurationIsComplete && codeMatches ? configuredCoupon : null,
  };
}
