// Compare server-secret values with browser output without printing those values.
import { readdir, readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
const root = new URL("../", import.meta.url);
const secrets = [];
const credentialFiles = (await readdir(root)).filter(
  (name) => /^\.env(?:\.|$)/.test(name) && !name.includes("example"),
);
try {
  await readFile(new URL(".vercel/.env.production.local", root));
  credentialFiles.push(".vercel/.env.production.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
for (const file of credentialFiles) {
  const env = parseEnv(await readFile(new URL(file, root), "utf8"));
  for (const [key, value] of Object.entries(env)) {
    if (
      !key.startsWith("VITE_") &&
      /SECRET|SERVICE_ROLE|SUPABASE_SERVICE|RESEND_API_KEY|ADMIN_PASSWORD|ADMIN_SESSION|QR_SIGNING/.test(
        key,
      ) &&
      value.length >= 16
    )
      secrets.push(value);
  }
}
const folder = new URL("../.vercel/output/static/", import.meta.url);
const files = await readdir(folder, { recursive: true });
let checked = 0;
for (const file of files.filter((name) => /\.(?:js|html|json|map)$/.test(name))) {
  const content = await readFile(new URL(file, folder), "utf8");
  checked++;
  assert.ok(
    !secrets.some((secret) => content.includes(secret)),
    `Server credential in browser output: ${file}`,
  );
  assert.ok(
    !["redeem_admission", "redeem_staff_admission", "admin_manage_staff", "scrypt$staff1$", "serverSupabaseConfiguration"].some(
      (marker) => content.includes(marker),
    ),
    `Server implementation in browser output: ${file}`,
  );
}
console.log(
  `PASS: ${checked} browser output files checked; no configured server-secret values or admission database implementation found. Values were not logged.`,
);
