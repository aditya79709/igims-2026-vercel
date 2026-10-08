import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, symlink, readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  connectionEnvironment,
  privateDirectory,
  backupStatus,
} from "../scripts/database-backup.mjs";

test("backup connections bind to the exact project and enforce TLS and read-only access", () => {
  const project = "yjlcqepuhhqxafuykbbz";
  const url = `postgresql://postgres.${project}:synthetic%21@aws-1-ap-south-1.pooler.supabase.com:5432/postgres`;
  const env = connectionEnvironment(url, project);
  assert.equal(env.PGSSLMODE, "verify-full");
  assert.equal(env.PGPASSWORD, "synthetic!");
  assert.match(env.PGOPTIONS, /default_transaction_read_only=on/);
  assert.throws(() => connectionEnvironment(url.replace(":5432", ":6543"), project));
  assert.throws(() => connectionEnvironment(url, "aaaaaaaaaaaaaaaaaaaa"));
  assert.throws(() =>
    connectionEnvironment(url.replace("supabase.com", "supabase.com.evil.invalid"), project),
  );
  assert.throws(() => connectionEnvironment("postgresql://owner@127.0.0.1/demo", project));
  assert.throws(() => connectionEnvironment("https://secret.invalid/password", project));
  assert.equal(
    connectionEnvironment("postgresql://owner@127.0.0.1/demo", "", true).PGSSLMODE,
    "disable",
  );
});

test("backup output refuses website paths, symlink escapes and broad destinations", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const external = await mkdtemp(join(tmpdir(), "cerebrexia-backup-path-test-"));
  await symlink(root, join(external, "website-link"));
  await assert.rejects(() => privateDirectory(join(root, "backups")));
  await assert.rejects(() => privateDirectory(join(external, "website-link", "backups")));
  await assert.rejects(() => privateDirectory("/"));
  await assert.rejects(() => privateDirectory("relative-folder"));
  assert.ok(await privateDirectory(join(external, "encrypted")));
});

test("backup archives and recovery identities are excluded from source and Vercel uploads", async () => {
  for (const name of [".gitignore", ".vercelignore"]) {
    const content = await readFile(new URL(`../${name}`, import.meta.url), "utf8");
    for (const pattern of ["*.dump", "*.age", "*.identity", "*.pgpass"])
      assert.ok(content.includes(pattern), `${name} excludes ${pattern}`);
  }
});

test("backup freshness never reports a missing, corrupt, expired or future archive as healthy", async () => {
  const output = await mkdtemp(join(tmpdir(), "cerebrexia-backup-status-"));
  const project = "synthetic";
  const now = Date.now();
  assert.equal((await backupStatus({ output, project, now })).status, "missing");
  const folder = join(output, "cerebrexia-synthetic");
  await mkdir(folder);
  const archive = Buffer.from("synthetic ciphertext - NOT a real archive");
  const manifest = {
    version: 1,
    project,
    status: "encrypted-export-complete",
    archive: "database.dump.age",
    startedAt: new Date(now - 3600000).toISOString(),
    bytes: archive.length,
    sha256: createHash("sha256").update(archive).digest("hex"),
  };
  const save = () => writeFile(join(folder, "manifest.json"), JSON.stringify(manifest));
  await writeFile(join(folder, manifest.archive), archive);
  await save();
  const recent = await backupStatus({ output, project, now });
  assert.equal(recent.status, "recent-local-snapshot");
  assert.equal(recent.encryptionAuthenticatedThisCheck, false);
  assert.equal(recent.offsiteCopy, "not-verified");
  assert.equal(
    (await backupStatus({ output, project, now: now + 27 * 3600000 })).status,
    "overdue",
  );
  assert.equal((await backupStatus({ output, project: "another-project", now })).status, "missing");
  manifest.startedAt = new Date(now + 3600000).toISOString();
  await save();
  assert.equal((await backupStatus({ output, project, now })).status, "invalid-timestamp");
  await writeFile(join(folder, manifest.archive), "damaged");
  assert.equal((await backupStatus({ output, project, now })).status, "corrupt-or-missing");
  await assert.rejects(() => backupStatus({ output, project, maxHours: NaN }));
});
