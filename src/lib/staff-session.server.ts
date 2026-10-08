import { randomBytes } from "node:crypto";
import { getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { staffDb } from "@/lib/staff-db.server";
import {
  makeStaffPassword,
  hashStaffPassword,
  verifyStaffPassword,
} from "@/lib/staff-password.server";
import {
  staffCookieHash,
  clearStaffCookie,
  setStaffCookie,
  staffFingerprint,
  tokenDigest,
} from "@/lib/staff-security.server";
import { staffIdentitySchema } from "@/lib/staff-types";

let dummyHash: Promise<string> | undefined;
export async function staffIdentity() {
  const hash = staffCookieHash();
  if (!hash) return null;
  const { data, error } = await staffDb.rpc("staff_password_context", { p_hash: hash });
  if (error) throw new Error("Check-in database is not ready. Contact the organiser.");
  if (!data) {
    clearStaffCookie();
    return null;
  }
  return staffIdentitySchema.parse(data);
}
export async function signInStaff(username: string, password: string) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const network = await staffDb.rpc("consume_staff_attempt", {
    p_key: staffFingerprint("ip:" + ip),
    p_max: 60,
    p_seconds: 900,
  });
  if (network.error) throw new Error("Check-in database is not ready. Contact the organiser.");
  if (!network.data)
    return { ok: false as const, message: "Too many sign-in attempts. Try again in 15 minutes." };
  const limit = await staffDb.rpc("consume_staff_attempt", {
    p_key: staffFingerprint("user:" + username),
    p_max: 8,
    p_seconds: 900,
  });
  if (limit.error) throw new Error("Team sign-in is unavailable. Try again shortly.");
  if (!limit.data)
    return { ok: false as const, message: "Too many sign-in attempts. Try again in 15 minutes." };
  const record = await staffDb.rpc("staff_login_record", { p_username: username });
  if (record.error) throw new Error("Team sign-in is unavailable. Try again shortly.");
  const parsed = z
    .object({ id: z.string().uuid(), hash: z.string(), active: z.boolean() })
    .nullable()
    .parse(record.data);
  dummyHash ??= hashStaffPassword(makeStaffPassword());
  const valid = await verifyStaffPassword(password, parsed?.hash ?? (await dummyHash));
  if (!valid || !parsed?.active)
    return {
      ok: false as const,
      message: "Incorrect username/password or inactive team account.",
    };
  const token = randomBytes(32).toString("hex");
  const session = await staffDb.rpc("start_staff_session", {
    p_staff: parsed.id,
    p_expected_hash: parsed.hash,
    p_token_hash: tokenDigest(token),
  });
  if (session.error || !session.data)
    return { ok: false as const, message: "Sign-in could not finish. Please retry." };
  setStaffCookie(token);
  return { ok: true as const };
}
export async function signOutStaff() {
  const hash = staffCookieHash();
  if (hash) {
    const { error } = await staffDb.rpc("end_staff_session", { p_hash: hash });
    if (error)
      throw new Error("Sign-out could not be confirmed. Retry before leaving this device.");
  }
  clearStaffCookie();
}
