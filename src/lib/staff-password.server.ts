import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP's scrypt alternative: N=2^15, r=8, p=3. Distinct staff hash format.
const prefix = "scrypt$staff1$32768$8$3";
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}
export function makeStaffPassword() {
  return `Cr!9${randomBytes(18).toString("base64url")}`;
}
export async function hashStaffPassword(password: string) {
  if (password.length < 16 || password.length > 200) throw new Error("Use 16–200 characters.");
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${prefix}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
export async function verifyStaffPassword(password: string, stored: string) {
  if (password.length > 200 || !stored.startsWith(prefix + "$")) return false;
  const parts = stored.split("$");
  if (parts.length !== 7) return false;
  const salt = Buffer.from(parts[5], "base64url"),
    expected = Buffer.from(parts[6], "base64url");
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = await derive(password, salt);
  return timingSafeEqual(expected, actual);
}
