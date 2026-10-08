import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
const PASSWORD_HASH_VERSION = "1";
const SCRYPT_COST = 32_768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;

function deriveScryptKey(password: string, salt: Buffer, length: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      length,
      {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
        maxmem: SCRYPT_MAX_MEMORY,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

const blockedPasswords = new Set([
  "admin1234567890!",
  "cerebrexia2026!",
  "password123456!",
  "qwerty123456789!",
]);

export function adminPasswordStrengthError(password: string) {
  if (password.length < 16) return "Use at least 16 characters.";
  if (password.length > 200) return "Use no more than 200 characters.";
  if (!/[a-z]/.test(password)) return "Add a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Add an uppercase letter.";
  if (!/[0-9]/.test(password)) return "Add a number.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Add a symbol.";
  if (/^(.)\1+$/.test(password)) return "Do not repeat a single character.";
  if (blockedPasswords.has(password.toLowerCase())) return "Choose a less predictable password.";
  return null;
}

export async function hashAdminPassword(password: string) {
  const strengthError = adminPasswordStrengthError(password);
  if (strengthError) throw new Error(strengthError);

  const salt = randomBytes(16);
  const derivedKey = await deriveScryptKey(password, salt, SCRYPT_KEY_LENGTH);

  return [
    "scrypt",
    PASSWORD_HASH_VERSION,
    String(SCRYPT_COST),
    String(SCRYPT_BLOCK_SIZE),
    String(SCRYPT_PARALLELIZATION),
    salt.toString("base64url"),
    derivedKey.toString("base64url"),
  ].join("$");
}

export async function verifyAdminPasswordHash(password: string, encodedHash: string) {
  const [algorithm, version, costText, blockSizeText, parallelizationText, saltText, hashText] =
    encodedHash.split("$");
  const cost = Number(costText);
  const blockSize = Number(blockSizeText);
  const parallelization = Number(parallelizationText);

  if (
    algorithm !== "scrypt" ||
    version !== PASSWORD_HASH_VERSION ||
    cost !== SCRYPT_COST ||
    blockSize !== SCRYPT_BLOCK_SIZE ||
    parallelization !== SCRYPT_PARALLELIZATION ||
    !saltText ||
    !hashText
  ) {
    return false;
  }

  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    if (salt.length !== 16 || expected.length !== SCRYPT_KEY_LENGTH) return false;
    const supplied = await deriveScryptKey(password, salt, expected.length);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  } catch {
    return false;
  }
}

export function constantTimePasswordMatch(suppliedPassword: string, expectedPassword: string) {
  const supplied = createHash("sha256").update(suppliedPassword).digest();
  const expected = createHash("sha256").update(expectedPassword).digest();
  return timingSafeEqual(supplied, expected);
}
