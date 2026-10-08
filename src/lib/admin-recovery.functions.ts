import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP, setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

const RECOVERY_MESSAGE =
  "If organiser recovery is available, a one-time code has been sent to the configured address.";
const INVALID_CODE_MESSAGE = "That code is invalid or has expired. Request a new code if needed.";
const INVALID_RESET_MESSAGE = "This reset session is invalid or has expired. Request a new code.";
const OTP_TTL_MS = 10 * 60 * 1000;

const otpSchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{8}$/),
});

const passwordResetSchema = z.object({
  challengeId: z.string().uuid(),
  resetToken: z.string().min(40).max(100),
  newPassword: z
    .string()
    .min(16)
    .max(200)
    .regex(/[a-z]/)
    .regex(/[A-Z]/)
    .regex(/[0-9]/)
    .regex(/[^A-Za-z0-9]/),
});

function protectRecoveryResponse() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Cookie, Origin, Sec-Fetch-Site",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    }),
  );
}

function isTrustedRecoveryRequest() {
  const fetchSite = getRequestHeader("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  const source = getRequestHeader("origin") ?? getRequestHeader("referer");
  const targetHost = getRequestHeader("host")?.split(",")[0]?.trim();
  if (!source || !targetHost) return false;

  try {
    const sourceUrl = new URL(source);
    if (sourceUrl.host !== targetHost) return false;
    if (process.env.NODE_ENV === "production") {
      if (sourceUrl.protocol !== "https:") return false;
      const configuredSiteUrl = process.env.PUBLIC_SITE_URL?.trim();
      if (configuredSiteUrl && sourceUrl.origin !== new URL(configuredSiteUrl).origin) return false;
      return true;
    }
    return (
      sourceUrl.protocol === "https:" ||
      sourceUrl.hostname === "localhost" ||
      sourceUrl.hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

async function logRecoveryAudit(
  action: string,
  targetId: string | null,
  details: Record<string, string | number | boolean | null> = {},
) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("admin_audit_log").insert({
      action,
      target_type: "session",
      target_id: targetId,
      details,
    });
    if (error) console.error("[Admin recovery] Audit entry failed", error.code);
  } catch {
    console.error("[Admin recovery] Audit service unavailable");
  }
}

function hmacFingerprint(secret: string, namespace: string, value: string) {
  return import("node:crypto").then(({ createHmac }) =>
    createHmac("sha256", secret).update(`${namespace}|${value}`).digest("hex"),
  );
}

async function recoveryFingerprints(recoveryEmail: string, recoverySecret: string) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const [accountFingerprint, networkFingerprint] = await Promise.all([
    hmacFingerprint(recoverySecret, "admin-recovery-account", recoveryEmail),
    hmacFingerprint(recoverySecret, "admin-recovery-network", ip),
  ]);
  return { accountFingerprint, networkFingerprint };
}

async function consumeRecoveryLimit(
  fingerprint: string,
  action: "request-account" | "request-network" | "verify-account" | "verify-network",
  limit: number,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("consume_admin_recovery_rate_limit", {
    p_fingerprint: fingerprint,
    p_action: action,
    p_limit: limit,
    p_window_seconds: 15 * 60,
    p_block_seconds: 30 * 60,
  });
  if (error) {
    console.error("[Admin recovery] Rate limiter unavailable", error.code);
    return false;
  }
  return data === true;
}

async function sendRecoveryEmail(
  configuration: {
    recoveryEmail: string;
    resendApiKey: string;
    emailFrom: string;
  },
  challengeId: string,
  otp: string,
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${configuration.resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `admin-recovery-${challengeId}`,
    },
    body: JSON.stringify({
      from: configuration.emailFrom,
      to: [configuration.recoveryEmail],
      subject: "CEREBREXIA organiser password reset code",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><p style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#986b19">Private organiser access</p><h1 style="font-size:25px">Reset your CEREBREXIA organiser password</h1><p>Enter this one-time code in the organiser console:</p><p style="font-size:32px;font-weight:800;letter-spacing:.24em;padding:18px 20px;background:#f7f2e8;border-radius:10px">${otp}</p><p>This code expires in 10 minutes and can be used only once. If you did not request it, no action is required.</p><p style="font-size:12px;color:#666">Never forward this code or send it in response to a message.</p></div>`,
      text: `CEREBREXIA organiser password reset\n\nYour one-time code is: ${otp}\n\nIt expires in 10 minutes and can be used only once. If you did not request it, no action is required.`,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok)
    throw new Error(`Email provider rejected recovery delivery (${response.status}).`);
}

export const requestAdminPasswordReset = createServerFn({ method: "POST" }).handler(async () => {
  protectRecoveryResponse();
  const { randomInt, randomUUID } = await import("node:crypto");
  const dummyChallengeId = randomUUID();
  if (!isTrustedRecoveryRequest()) {
    return { ok: false as const, challengeId: dummyChallengeId, message: RECOVERY_MESSAGE };
  }

  const { adminRecoveryConfiguration } = await import("@/lib/admin-session.server");
  const configuration = adminRecoveryConfiguration();
  if (configuration.missing.length) {
    console.error("[Admin recovery] Server configuration is incomplete", configuration.missing);
    await logRecoveryAudit("admin.recovery.configuration_unavailable", null);
    return { ok: true as const, challengeId: dummyChallengeId, message: RECOVERY_MESSAGE };
  }

  try {
    const { accountFingerprint, networkFingerprint } = await recoveryFingerprints(
      configuration.recoveryEmail,
      configuration.recoverySecret,
    );
    const [accountAllowed, networkAllowed] = await Promise.all([
      consumeRecoveryLimit(accountFingerprint, "request-account", 3),
      consumeRecoveryLimit(networkFingerprint, "request-network", 3),
    ]);
    if (!accountAllowed || !networkAllowed) {
      await logRecoveryAudit("admin.recovery.request_throttled", null);
      return { ok: true as const, challengeId: dummyChallengeId, message: RECOVERY_MESSAGE };
    }

    const challengeId = randomUUID();
    const otp = randomInt(0, 100_000_000).toString().padStart(8, "0");
    const otpHash = await hmacFingerprint(
      configuration.recoverySecret,
      `admin-recovery-otp|${challengeId}`,
      otp,
    );
    const now = new Date();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("admin_recovery_challenges")
      .update({
        consumed_at: now.toISOString(),
        reset_token_hash: null,
        reset_token_expires_at: null,
      })
      .eq("account_fingerprint", accountFingerprint)
      .is("consumed_at", null);
    const { error } = await supabaseAdmin.from("admin_recovery_challenges").insert({
      id: challengeId,
      account_fingerprint: accountFingerprint,
      network_fingerprint: networkFingerprint,
      otp_hash: otpHash,
      expires_at: new Date(now.getTime() + OTP_TTL_MS).toISOString(),
      max_attempts: 5,
    });
    if (error) throw new Error(`Challenge could not be stored (${error.code}).`);

    try {
      await sendRecoveryEmail(configuration, challengeId, otp);
    } catch (error) {
      await supabaseAdmin
        .from("admin_recovery_challenges")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", challengeId);
      console.error(
        "[Admin recovery] Email delivery failed",
        error instanceof Error ? error.message : "unknown",
      );
      await logRecoveryAudit("admin.recovery.delivery_failed", challengeId);
      return { ok: true as const, challengeId: dummyChallengeId, message: RECOVERY_MESSAGE };
    }

    await logRecoveryAudit("admin.recovery.requested", challengeId, { delivered: true });
    return { ok: true as const, challengeId, message: RECOVERY_MESSAGE };
  } catch (error) {
    console.error(
      "[Admin recovery] Request failed",
      error instanceof Error ? error.message : "unknown",
    );
    await logRecoveryAudit("admin.recovery.request_failed", null);
    return { ok: true as const, challengeId: dummyChallengeId, message: RECOVERY_MESSAGE };
  }
});

export const verifyAdminPasswordResetOtp = createServerFn({ method: "POST" })
  .validator(otpSchema)
  .handler(async ({ data }) => {
    protectRecoveryResponse();
    if (!isTrustedRecoveryRequest()) {
      return { ok: false as const, message: INVALID_CODE_MESSAGE };
    }

    const { adminRecoveryConfiguration } = await import("@/lib/admin-session.server");
    const configuration = adminRecoveryConfiguration();
    if (configuration.missing.length) {
      return { ok: false as const, message: INVALID_CODE_MESSAGE };
    }

    try {
      const { randomBytes } = await import("node:crypto");
      const { accountFingerprint, networkFingerprint } = await recoveryFingerprints(
        configuration.recoveryEmail,
        configuration.recoverySecret,
      );
      const [accountAllowed, networkAllowed] = await Promise.all([
        consumeRecoveryLimit(accountFingerprint, "verify-account", 20),
        consumeRecoveryLimit(networkFingerprint, "verify-network", 15),
      ]);
      if (!accountAllowed || !networkAllowed) {
        await logRecoveryAudit("admin.recovery.verification_throttled", data.challengeId);
        return { ok: false as const, message: INVALID_CODE_MESSAGE };
      }

      const resetToken = randomBytes(32).toString("base64url");
      const [otpHash, resetTokenHash] = await Promise.all([
        hmacFingerprint(
          configuration.recoverySecret,
          `admin-recovery-otp|${data.challengeId}`,
          data.otp,
        ),
        hmacFingerprint(
          configuration.recoverySecret,
          `admin-recovery-reset|${data.challengeId}`,
          resetToken,
        ),
      ]);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: verified, error } = await supabaseAdmin.rpc("verify_admin_recovery_challenge", {
        p_challenge_id: data.challengeId,
        p_account_fingerprint: accountFingerprint,
        p_otp_hash: otpHash,
        p_reset_token_hash: resetTokenHash,
      });
      if (error || verified !== true) {
        await logRecoveryAudit("admin.recovery.verification_failed", data.challengeId);
        return { ok: false as const, message: INVALID_CODE_MESSAGE };
      }

      await logRecoveryAudit("admin.recovery.verified", data.challengeId);
      return { ok: true as const, resetToken };
    } catch {
      await logRecoveryAudit("admin.recovery.verification_failed", data.challengeId);
      return { ok: false as const, message: INVALID_CODE_MESSAGE };
    }
  });

export const completeAdminPasswordReset = createServerFn({ method: "POST" })
  .validator(passwordResetSchema)
  .handler(async ({ data }) => {
    protectRecoveryResponse();
    if (!isTrustedRecoveryRequest()) {
      return { ok: false as const, message: INVALID_RESET_MESSAGE };
    }

    const { adminRecoveryConfiguration } = await import("@/lib/admin-session.server");
    const configuration = adminRecoveryConfiguration();
    if (configuration.missing.length) {
      return { ok: false as const, message: INVALID_RESET_MESSAGE };
    }

    try {
      const { adminPasswordStrengthError, hashAdminPassword } =
        await import("@/lib/admin-password.server");
      const strengthError = adminPasswordStrengthError(data.newPassword);
      if (strengthError) return { ok: false as const, message: strengthError };

      const { accountFingerprint } = await recoveryFingerprints(
        configuration.recoveryEmail,
        configuration.recoverySecret,
      );
      const [resetTokenHash, passwordHash] = await Promise.all([
        hmacFingerprint(
          configuration.recoverySecret,
          `admin-recovery-reset|${data.challengeId}`,
          data.resetToken,
        ),
        hashAdminPassword(data.newPassword),
      ]);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: sessionVersion, error } = await supabaseAdmin.rpc(
        "complete_admin_password_reset",
        {
          p_challenge_id: data.challengeId,
          p_account_fingerprint: accountFingerprint,
          p_reset_token_hash: resetTokenHash,
          p_password_hash: passwordHash,
        },
      );
      if (error || typeof sessionVersion !== "number") {
        await logRecoveryAudit("admin.recovery.reset_failed", data.challengeId);
        return { ok: false as const, message: INVALID_RESET_MESSAGE };
      }

      await logRecoveryAudit("admin.recovery.password_changed", data.challengeId, {
        sessionsInvalidated: true,
        credentialVersion: sessionVersion,
      });
      return {
        ok: true as const,
        message: "Password updated. Sign in with your new organiser password.",
      };
    } catch {
      await logRecoveryAudit("admin.recovery.reset_failed", data.challengeId);
      return { ok: false as const, message: INVALID_RESET_MESSAGE };
    }
  });
