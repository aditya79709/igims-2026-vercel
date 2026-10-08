// Restores SYNTHETIC data to a freshly created LOCAL cluster only. No live URL input.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, writeFile, cp } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { initializeIdentity, createBackup, verifyBackup } from "./database-backup.mjs";

const runtime = process.env.ADMISSION_PG_RUNTIME;
if (!runtime || !process.env.BACKUP_PG_DUMP_BIN || !process.env.BACKUP_AGE_BIN)
  throw new Error(
    "Provide the isolated Postgres runtime and backup tool paths; no live database URL is accepted.",
  );
const require = createRequire(join(runtime, "package.json"));
const { Client } = require("pg");
const native = join(runtime, "node_modules/@embedded-postgres/darwin-arm64/native/bin");
const root = await mkdtemp(join(tmpdir(), "cerebrexia-recovery-drill-"));
const cluster = join(root, "cluster");
const listener = createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
const clients = [];
let running = false;
const connect = async (database = "postgres") => {
  const client = new Client({ host: "127.0.0.1", port, user: "test_owner", database });
  await client.connect();
  clients.push(client);
  return client;
};
const hash = (value) => createHash("sha256").update(value).digest("hex");
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
async function fingerprint(db) {
  const tables = (
    await db.query(
      "select schemaname,tablename from pg_tables where schemaname in ('public','auth') order by 1,2",
    )
  ).rows;
  const data = {};
  for (const t of tables) {
    const rows = (await db.query(`select * from ${quote(t.schemaname)}.${quote(t.tablename)}`))
      .rows;
    data[t.schemaname + "." + t.tablename] = {
      count: rows.length,
      digest: hash(JSON.stringify(rows.map((r) => JSON.stringify(r)).sort())),
    };
  }
  const rls = (
    await db.query(
      "select relname,relrowsecurity,relforcerowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' order by relname",
    )
  ).rows;
  return { data, rls };
}
try {
  execFileSync(
    join(native, "initdb"),
    ["-D", cluster, "-U", "test_owner", "--auth=trust", "--no-locale", "--encoding=UTF8"],
    { stdio: "ignore" },
  );
  execFileSync(
    join(native, "pg_ctl"),
    [
      "-D",
      cluster,
      "-l",
      join(root, "postgres.log"),
      "-o",
      `-h 127.0.0.1 -p ${port} -k ${root}`,
      "-w",
      "start",
    ],
    { stdio: "ignore" },
  );
  running = true;
  const source = await connect();
  await source.query(`create role postgres superuser; create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort())
    await source.query(
      (await readFile(new URL(f, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  const owner = randomUUID();
  await source.query("insert into auth.users(id) values($1)", [owner]);
  await source.query(
    "insert into profiles(id,email,full_name,college,year_of_study,city) values($1,'recovery@example.invalid','Synthetic Recovery Person','Synthetic College','First Year','Patna')",
    [owner],
  );
  const r = (
    await source.query(
      `insert into registrations(user_id,full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition)
    values($1,'Synthetic Recovery Person','recovery@example.invalid','9876543210','Synthetic College','paid',true,'2026') returning id,delegate_id,pass_token`,
      [owner],
    )
  ).rows[0];
  const staff = (
    await source.query("select admin_manage_staff('synthetic','create',null,$1) as id", [
      JSON.stringify({
        username: "recovery-team",
        displayName: "Recovery Team",
        hash: "scrypt$staff1$synthetic-not-a-password",
      }),
    ])
  ).rows[0].id;
  await source.query("select admin_manage_staff('synthetic','assign',$1,$2)", [
    staff,
    JSON.stringify({ eventKey: "day:2026-12-18", eventName: "Day 1", gate: "Gate A" }),
  ]);
  const session = hash("synthetic-session");
  await source.query("select start_staff_session($1,$2,$3)", [
    staff,
    "scrypt$staff1$synthetic-not-a-password",
    session,
  ]);
  const scan = (db) =>
    db.query("select redeem_staff_admission($1,'day:2026-12-18','Gate A',$2,$3) as v", [
      session,
      r.pass_token,
      hash(r.pass_token),
    ]);
  assert.equal((await scan(source)).rows[0].v.result, "accepted");
  const before = await fingerprint(source);
  const identity = join(root, "keys", "recovery.identity");
  const { recipientFile } = await initializeIdentity(identity);
  const envFile = join(root, "synthetic.env");
  await writeFile(
    envFile,
    `BACKUP_DATABASE_URL=postgresql://test_owner@127.0.0.1:${port}/postgres\n`,
    { mode: 0o600 },
  );
  const args = { output: join(root, "encrypted"), recipientFile, envFile, localTest: true };
  const backup = await createBackup(args);
  assert.equal(
    (await verifyBackup({ backup: backup.folder, identity })).encryptionAuthenticated,
    true,
  );

  // Demonstrate recovery from data loss WITHOUT deleting or changing source records.
  const targetName = "restore_" + randomUUID().replaceAll("-", "");
  await source.query(`create database ${quote(targetName)}`);
  const target = await connect(targetName);
  assert.equal(
    (await target.query("select count(*)::int as n from pg_tables where schemaname='public'"))
      .rows[0].n,
    0,
  );
  // Synthetic archive only, decrypted in memory and piped into a local restore transaction.
  const dump = execFileSync(
    process.env.BACKUP_AGE_BIN,
    ["--decrypt", "--identity", identity, join(backup.folder, "database.dump.age")],
    { maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] },
  );
  const restoreEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("PG")),
  );
  Object.assign(restoreEnv, {
    PGHOST: "127.0.0.1",
    PGPORT: String(port),
    PGUSER: "test_owner",
    PGDATABASE: targetName,
    PGSSLMODE: "disable",
  });
  execFileSync(
    process.env.BACKUP_PG_RESTORE_BIN,
    ["--no-owner", "--exit-on-error", "--single-transaction", "--dbname", targetName],
    { env: restoreEnv, input: dump, maxBuffer: 8 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] },
  );
  assert.deepEqual(
    await fingerprint(target),
    before,
    "All table values, IDs, QR credentials, attendance, outbox and RLS survived restoration.",
  );
  assert.equal(
    (await scan(target)).rows[0].v.result,
    "already_used",
    "Restoring does not reopen an already used entry.",
  );
  await target.query("set role anon");
  await assert.rejects(() => target.query("select * from staff_accounts"));
  await target.query("reset role");

  const wrongIdentity = join(root, "other-keys", "wrong.identity");
  await initializeIdentity(wrongIdentity);
  await assert.rejects(() => verifyBackup({ backup: backup.folder, identity: wrongIdentity }));
  const corrupt = join(root, "corrupt");
  await cp(backup.folder, corrupt, { recursive: true });
  const file = join(corrupt, "database.dump.age");
  const damaged = await readFile(file);
  damaged[damaged.length - 10] ^= 1;
  await writeFile(file, damaged);
  await assert.rejects(() => verifyBackup({ backup: corrupt, identity }), /checksum mismatch/);
  // Even if an attacker changes the unkeyed checksum, age authentication must reject it.
  const manifest = JSON.parse(await readFile(join(corrupt, "manifest.json"), "utf8"));
  manifest.sha256 = hash(damaged);
  await writeFile(join(corrupt, "manifest.json"), JSON.stringify(manifest));
  await assert.rejects(() => verifyBackup({ backup: corrupt, identity }));
  const savedDumpTool = process.env.BACKUP_PG_DUMP_BIN;
  process.env.BACKUP_PG_DUMP_BIN = "/usr/bin/false";
  await assert.rejects(() => createBackup({ ...args, output: join(root, "failed") }));
  process.env.BACKUP_PG_DUMP_BIN = savedDumpTool;
  const failed = await readdir(join(root, "failed"));
  for (const f of failed)
    assert.equal((await readdir(join(root, "failed", f))).includes("manifest.json"), false);
  const report = {
    completedAt: new Date().toISOString(),
    scope: "synthetic-only; no production restore performed",
    allTablesRestored: Object.keys(before.data).length,
    stableDelegateIdAndQR: true,
    attendanceAndRlsPreserved: true,
    wrongKeyRejected: true,
    corruptArchiveRejected: true,
    failedExportNeverMarkedComplete: true,
  };
  await writeFile(join(root, "report.json"), JSON.stringify(report, null, 2));
  console.log("PASS", JSON.stringify(report), "Evidence:", root);
} catch (error) {
  console.error(
    "Recovery drill failed:",
    error.stderr
      ? "Local PostgreSQL restore/tool step failed; production was not touched."
      : error.message,
  );
  process.exitCode = 1;
} finally {
  for (const client of clients) await client.end();
  if (running)
    execFileSync(join(native, "pg_ctl"), ["-D", cluster, "-m", "fast", "-w", "stop"], {
      stdio: "ignore",
    });
}
