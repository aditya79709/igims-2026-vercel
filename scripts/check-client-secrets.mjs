import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

// Read-only heuristic, not a pentest. Never prints or persists credential values.
const patterns = {
  privateKey: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  secretApiKey: /\b(?:sk_live_|sb_secret_)[A-Za-z0-9_-]{20,}/,
  githubToken: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}/,
  awsAccessKey: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  databasePassword: /postgres(?:ql)?:\/\/[^\s:@]+:[^\s$\{][^\s@]{6,}@/,
};
const secrets = [];
for (const file of await readdir(".")) {
  if (!/^\.env(?:\.|$)/.test(file)) continue;
  for (const line of (await readFile(file, "utf8")).split("\n")) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, name, raw] = match;
    if (!/(SECRET|SERVICE_ROLE|PASSWORD|PRIVATE_KEY|ACCESS_TOKEN|SIGNING|ENCRYPTION)/.test(name))
      continue;
    if (/^(?:VITE_|PUBLIC_)/.test(name)) continue;
    const value = raw.replace(/^(["'])(.*)\1$/, "$2");
    if (value.length >= 16 && !value.includes("${")) secrets.push(value);
  }
}
const findings = [];
let checked = 0;
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (/\.(?:js|mjs|css|html|json|map)$/.test(entry.name)) {
      checked++;
      const text = await readFile(file, "utf8");
      for (const [type, pattern] of Object.entries(patterns))
        if (pattern.test(text)) findings.push({ file, type });
      if (secrets.some((secret) => text.includes(secret)))
        findings.push({ file, type: "localPrivateEnvironmentValue" });
      for (const token of text.matchAll(
        /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
      )) {
        try {
          const payload = JSON.parse(Buffer.from(token[0].split(".")[1], "base64url").toString());
          if (payload.role === "service_role")
            findings.push({ file, type: "supabaseServiceRoleJwt" });
        } catch {
          // Non-JWT strings are not credentials solely because they resemble one.
        }
      }
    }
  }
}
await walk(".vercel/output/static");
console.log(JSON.stringify({ checked, privateValuesCompared: secrets.length, findings }, null, 2));
assert.equal(
  findings.length,
  0,
  "Potential private credential in public build; inspect locally before deployment.",
);
