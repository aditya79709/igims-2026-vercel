import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, lstat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await readFile(join(root, "SOURCE-CHECKSUMS.json"), "utf8"));
for (const entry of manifest.files) {
  assert.ok(!entry.path.startsWith("/") && !entry.path.split("/").includes(".."));
  for (const part of entry.path.split("/")) {
    assert.ok(!/^\.env(?:\.|$)/.test(part) || part === ".env.example",
      `Private environment file listed in archive: ${entry.path}`);
    assert.ok(!/^\.backend-/.test(part) && !/\.(?:agekey|identity|pgpass|dump)$/.test(part),
      `Private operator file listed in archive: ${entry.path}`);
  }
  const file = join(root, entry.path);
  assert.ok((await lstat(file)).isFile(), `Missing regular file: ${entry.path}`);
  const bytes = await readFile(file);
  assert.equal(bytes.length, entry.bytes, `Size mismatch: ${entry.path}`);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256,
    `Checksum mismatch: ${entry.path}`);
}

console.log(`Verified ${manifest.files.length} unchanged packaged files. No private environment/operator files listed.`);
