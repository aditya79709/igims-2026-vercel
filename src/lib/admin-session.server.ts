import { useSession as getSession } from "@tanstack/react-start/server";
import { serverSupabaseConfiguration } from "@/integrations/supabase/env.server";

type AdminSessionData = {
  authenticated?: boolean;
  credentialVersion?: number;
  sessionId?: string;
  issuedAt?: number;
  lastSeenAt?: number;
};

const ADMIN_ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export function adminConfiguration() {
  const missing: string[] = [];
  const sessionSecret = process.env.ADMIN_SESSION_SECRET ?? "";
  const adminPassword = process.env.ADMIN_DASHBOARD_PASSWORD ?? "";
  const rateLimitSecret = process.env.REGISTRATION_RATE_LIMIT_SECRET ?? sessionSecret;
  const couponHashSecret = process.env.COUPON_HASH_SECRET ?? "";

  if (sessionSecret.length < 32) missing.push("ADMIN_SESSION_SECRET");
  if (adminPassword.length < 16) missing.push("ADMIN_DASHBOARD_PASSWORD");
  if (rateLimitSecret.length < 32) missing.push("REGISTRATION_RATE_LIMIT_SECRET");
  if (couponHashSecret.length < 32) missing.push("COUPON_HASH_SECRET");
  missing.push(...serverSupabaseConfiguration().missing);

  return { missing, sessionSecret, adminPassword, rateLimitSecret };
}

export function adminRecoveryConfiguration() {
  const recoveryEmail = process.env.ADMIN_RECOVERY_EMAIL?.trim().toLowerCase() ?? "";
  const recoverySecret = process.env.ADMIN_RECOVERY_SECRET ?? "";
  const resendApiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const emailFrom = process.env.EMAIL_FROM?.trim() ?? "";
  const missing: string[] = [];
  const fromAddress = (emailFrom.match(/<([^<>]+)>/)?.[1] ?? emailFrom).trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
    missing.push("ADMIN_RECOVERY_EMAIL");
  }
  if (recoverySecret.length < 32) missing.push("ADMIN_RECOVERY_SECRET");
  if (!resendApiKey) missing.push("RESEND_API_KEY");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromAddress)) missing.push("EMAIL_FROM");

  return { missing, recoveryEmail, recoverySecret, resendApiKey, emailFrom };
}

export async function getAdminCredentialState() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("admin_security_state")
    .select("password_hash, session_version")
    .eq("singleton", true)
    .maybeSingle();

  if (error || !data) {
    console.error("[Admin] Credential state is unavailable", error?.code ?? "missing-row");
    throw new Error("The organiser credential service is unavailable.");
  }

  return { passwordHash: data.password_hash, sessionVersion: data.session_version };
}

export async function verifyAdminCredential(password: string) {
  const configuration = adminConfiguration();
  const state = await getAdminCredentialState();
  const { constantTimePasswordMatch, verifyAdminPasswordHash } =
    await import("@/lib/admin-password.server");
  const valid = state.passwordHash
    ? await verifyAdminPasswordHash(password, state.passwordHash)
    : constantTimePasswordMatch(password, configuration.adminPassword);
  return { valid, sessionVersion: state.sessionVersion };
}

export function getAdminSession() {
  const { sessionSecret } = adminConfiguration();
  if (sessionSecret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters.");
  }

  return getSession<AdminSessionData>({
    name: process.env.NODE_ENV === "production" ? "__Host-cerebrexia-ops-v4" : "cerebrexia-ops-v4",
    password: sessionSecret,
    cookie: {
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 8,
    },
  });
}

export async function requireAdminSession() {
  const session = await getAdminSession();
  const now = Date.now();
  const { authenticated, credentialVersion, issuedAt, lastSeenAt, sessionId } = session.data;

  const expired =
    !authenticated ||
    !credentialVersion ||
    !sessionId ||
    !issuedAt ||
    !lastSeenAt ||
    now - issuedAt > ADMIN_ABSOLUTE_TIMEOUT_MS ||
    now - lastSeenAt > ADMIN_IDLE_TIMEOUT_MS;

  if (expired) {
    if (authenticated) await session.clear();
    return null;
  }

  try {
    const state = await getAdminCredentialState();
    if (credentialVersion !== state.sessionVersion) {
      await session.clear();
      return null;
    }
  } catch {
    await session.clear();
    return null;
  }

  if (now - lastSeenAt > 5 * 60 * 1000) {
    await session.update({ ...session.data, lastSeenAt: now });
  }

  return session;
}

/** Shared organiser credentials: sign-out revokes every previously issued session. */
export async function revokeAdminSessions(credentialVersion: number) {
  const nextVersion = credentialVersion + 1;
  if (!Number.isSafeInteger(nextVersion) || credentialVersion < 1) {
    throw new Error("Sign out could not be confirmed. Retry before leaving this device.");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("admin_security_state")
    .update({ session_version: nextVersion, updated_at: new Date().toISOString() })
    .eq("singleton", true)
    .eq("session_version", credentialVersion)
    .select("session_version")
    .maybeSingle();
  if (error || data?.session_version !== nextVersion) {
    throw new Error("Sign out could not be confirmed. Retry before leaving this device.");
  }
}

export async function startAdminSession(credentialVersion: number) {
  const { randomUUID } = await import("node:crypto");
  const session = await getAdminSession();
  const now = Date.now();
  await session.update({
    authenticated: true,
    credentialVersion,
    sessionId: randomUUID(),
    issuedAt: now,
    lastSeenAt: now,
  });
  return session;
}
