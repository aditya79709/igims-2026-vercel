// Isolated native Postgres proof, never uses .env or a production connection.
// ADMISSION_PG_RUNTIME points to a temporary npm prefix containing pg and
// @embedded-postgres/darwin-arm64. The generated cluster is retained for review.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { randomUUID, createHash } from "node:crypto";
import assert from "node:assert/strict";
const runtime = process.env.ADMISSION_PG_RUNTIME;
if (!runtime)
  throw new Error("Provide the isolated ADMISSION_PG_RUNTIME prefix, not a database URL.");
const require = createRequire(join(runtime, "package.json"));
const { Client } = require("pg");
const binary = join(runtime, "node_modules/@embedded-postgres/darwin-arm64/native/bin");
const root = await mkdtemp(join(tmpdir(), "cerebrexia-admission-pg-"));
const cluster = join(root, "cluster");
const listener = createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
const clients = [];
const hash = (value) => createHash("sha256").update(value).digest("hex");
let running = false;
try {
  execFileSync(
    join(binary, "initdb"),
    ["-D", cluster, "-U", "test_owner", "--auth=trust", "--no-locale", "--encoding=UTF8"],
    { stdio: "ignore" },
  );
  execFileSync(
    join(binary, "pg_ctl"),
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
  const connect = async () => {
    const client = new Client({
      host: "127.0.0.1",
      port,
      user: "test_owner",
      database: "postgres",
    });
    await client.connect();
    clients.push(client);
    return client;
  };
  const db = await connect();
  await db.query(`create role postgres superuser; create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort())
    await db.query(
      (await readFile(new URL(file, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  await db.query("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
  const owner = randomUUID();
  const staff = Array.from({ length: 10 }, () => randomUUID());
  for (const id of [owner, ...staff]) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query(
      "insert into profiles(id,email,full_name,college,year_of_study,city) values($1,$2,'Synthetic Person','Synthetic College','First Year','Patna')",
      [id, `${id}@example.invalid`],
    );
  }
  for (const id of staff)
    await db.query(
      "insert into event_staff(user_id,event_key,event_name,gate) values($1,'day:2026-12-18','Festival day',$2)",
      [id, staff.indexOf(id)%2 ? "Gate B" : "Gate A"],
    );
  const registration = async () =>
    (
      await db.query(
        `insert into registrations(user_id,full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition)
    values($1,'Synthetic Person','test@example.invalid','9876543210','Synthetic College','paid',true,'2026') returning id,pass_token`,
        [owner],
      )
    ).rows[0];
  const phones = await Promise.all(staff.map(() => connect()));
  for (const phone of phones) await phone.query("set role service_role");
  const scan = (client, token, id) =>
    client.query("select redeem_admission($1,'day:2026-12-18',$4,$2,$3) as result", [
      id,
      token,
      hash(token),
      staff.indexOf(id)%2 ? "Gate B" : "Gate A",
    ]);
  const r = await registration();
  const results = await Promise.all(phones.map((phone, i) => scan(phone, r.pass_token, staff[i])));
  const states = results.map((value) => value.rows[0].result.result);
  assert.equal(states.filter((s) => s === "accepted").length, 1);
  assert.equal(states.filter((s) => s === "already_used").length, 9);
  const logs = await db.query(
    "select result,count(*)::int as n from ticket_scan_logs group by result",
  );
  assert.equal(logs.rows.find((r) => r.result === "accepted").n, 1);
  console.log(
    "PASS: 10 independent connections + 10 staff identities = 1 accepted, 9 already used.",
  );
  const refund = await registration();
  await db.query("begin");
  await db.query("update registrations set payment_status='refunded' where id=$1", [refund.id]);
  const pending = scan(phones[0], refund.pass_token, staff[0]);
  // Observe actual lock contention, not just timing a sequential test.
  let waiting = false;
  for (let i = 0; i < 30; i++) {
    const { rows } = await db.query(
      "select count(*)::int as n from pg_stat_activity where wait_event_type='Lock' and query like '%redeem_admission%'",
    );
    if (rows[0].n > 0) {
      waiting = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.equal(waiting, true);
  await db.query("commit");
  assert.equal((await pending).rows[0].result.result, "revoked");
  console.log(
    "PASS: a scan blocked behind a concurrent refund returns revoked after the refund commits.",
  );
  await db.query("update registrations set pass_token=gen_random_uuid() where id=$1", [r.id]);
  assert.equal(
    (await scan(phones[0], r.pass_token, staff[0])).rows[0].result.result,
    "ticket_not_found",
  );
  const replacement = (await db.query("select pass_token from registrations where id=$1", [r.id]))
    .rows[0].pass_token;
  assert.equal(
    (await scan(phones[0], replacement, staff[0])).rows[0].result.result,
    "already_used",
  );
  console.log("PASS: rotation invalidates the old QR without resetting consumed entries.");
  const passwordHash = "scrypt$staff1$synthetic-hash-not-a-login-password";
  const accounts = [];
  for (let i = 0; i < 10; i++) {
    const id = (
      await db.query("select admin_manage_staff('test','create',null,$1) id", [
        JSON.stringify({
          username: `gate-${i}`,
          displayName: `Synthetic Staff ${i}`,
          hash: passwordHash,
        }),
      ])
    ).rows[0].id;
    await db.query("select admin_manage_staff('test','assign',$1,$2)", [
      id,
      JSON.stringify({ eventKey: "day:2026-12-18", eventName: "Day 1", gate: i%2 ? "Gate B" : "Gate A" }),
    ]);
    const session = hash(randomUUID());
    await db.query("select start_staff_session($1,$2,$3)", [id, passwordHash, session]);
    accounts.push({ id, session });
  }
  const passwordScan = (client, token, i) =>
    client.query("select redeem_staff_admission($1,'day:2026-12-18',$4,$2,$3) result", [
      accounts[i].session,
      token,
      hash(token),
      i%2 ? "Gate B" : "Gate A",
    ]);
  const fresh = await registration();
  const passwordResults = await Promise.all(
    phones.map((phone, i) => passwordScan(phone, fresh.pass_token, i)),
  );
  assert.equal(passwordResults.filter((r) => r.rows[0].result.result === "accepted").length, 1);
  assert.equal(passwordResults.filter((r) => r.rows[0].result.result === "already_used").length, 9);
  console.log("PASS: 10 independent password sessions: exactly one admission, nine duplicates.");
  const winning = passwordResults.find(r => r.rows[0].result.result === "accepted").rows[0].result;
  assert.ok(passwordResults.every(r => r.rows[0].result.details.gate === winning.details.gate));
  assert.ok(passwordResults.every(r => r.rows[0].result.details.checkedInBy === winning.details.checkedInBy));
  console.log("PASS: simultaneous requests at two gates retain the same original gate and staff.");
  const waitForStaffLock = async () => {
    for (let i = 0; i < 40; i++) {
      const rows = (
        await db.query(
          "select count(*)::int n from pg_stat_activity where wait_event_type='Lock' and query like '%select redeem_staff_admission%'",
        )
      ).rows;
      if (rows[0].n) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error("Expected a real concurrent staff lock wait.");
  };
  for (const action of ["reset", "state"]) {
    const index = action === "reset" ? 0 : 1;
    const candidate = await registration();
    await db.query("begin");
    await db.query("select admin_manage_staff('test',$1,$2,$3)", [
      action,
      accounts[index].id,
      JSON.stringify(action === "reset" ? { hash: passwordHash + "-changed" } : { active: false }),
    ]);
    const waitingScan = passwordScan(phones[index], candidate.pass_token, index);
    await waitForStaffLock();
    await db.query("commit");
    assert.equal((await waitingScan).rows[0].result.result, "unauthorized");
    console.log(`PASS: concurrent ${action} revokes the waiting staff scan.`);
  }
  // Prove the time is read after a real row-lock wait, not when the request starts.
  const midnight = await registration();
  await db.query("create table qr_test_clock(value timestamptz); insert into qr_test_clock values('2026-12-18 23:59:59+05:30'); grant select on qr_test_clock to service_role");
  await db.query("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select value from public.qr_test_clock$$");
  await db.query("begin");
  await db.query("select id from registrations where id=$1 for update", [midnight.id]);
  const crossing = passwordScan(phones[2], midnight.pass_token, 2);
  await waitForStaffLock();
  await db.query("update qr_test_clock set value='2026-12-19 00:00:00+05:30'");
  await db.query("commit");
  assert.equal((await crossing).rows[0].result.result, "not_valid_today");
  assert.equal((await db.query("select status from admission_entitlements where registration_id=$1 and event_key='day:2026-12-18'", [midnight.id])).rows[0].status, "issued");
  await db.query("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
  console.log("PASS: a request waiting across IST midnight is rejected without consuming yesterday's pass.");
  const grouped = await registration();
  await db.query("update registrations set group_size=2 where id=$1", [grouped.id]);
  const groupCode = (
    await db.query("select delegate_id from registrations where id=$1", [grouped.id])
  ).rows[0].delegate_id;
  await db.query("select save_group_roster($1,$2,0,$3)", [
    groupCode,
    owner,
    JSON.stringify([
      { fullName: "Member One", college: "College A" },
      { fullName: "Member Two", college: "College B" },
    ]),
  ]);
  await Promise.all(
    [phones[2], phones[3]].map((phone) =>
      phone.query("select approve_group_roster('test',$1,1)", [groupCode]),
    ),
  );
  const members = (
    await db.query("select * from group_pass_members where registration_id=$1 order by position", [
      grouped.id,
    ])
  ).rows;
  assert.equal(members.length, 2);
  assert.equal(
    (
      await db.query("select count(*)::int n from member_admissions where member_id=$1", [
        members[0].id,
      ])
    ).rows[0].n,
    3,
  );
  const memberResults = await Promise.all(
    phones.slice(2).map((phone, i) => passwordScan(phone, members[0].pass_token, i + 2)),
  );
  assert.equal(memberResults.filter((r) => r.rows[0].result.result === "accepted").length, 1);
  assert.equal(memberResults.filter((r) => r.rows[0].result.result === "already_used").length, 7);
  await db.query("begin");
  await db.query("update registrations set payment_status='refunded' where id=$1", [grouped.id]);
  const memberRefund = passwordScan(phones[2], members[1].pass_token, 2);
  await waitForStaffLock();
  await db.query("commit");
  assert.equal((await memberRefund).rows[0].result.result, "revoked");
  console.log(
    "PASS: concurrent group approvals are idempotent; duplicate member scans and concurrent refunds are safe.",
  );
  if (process.env.STAFF_ADVISORS === "1") {
    const advisors = execFileSync(
      "/Users/aditya/.npm/_npx/b96a6bd565c470ce/node_modules/.bin/supabase",
      [
        "db",
        "advisors",
        "--db-url",
        `postgresql://test_owner@127.0.0.1:${port}/postgres?sslmode=disable`,
        "--type",
        "security",
        "--level",
        "warn",
        "--fail-on",
        "error",
      ],
      { cwd: fileURLToPath(new URL("../", import.meta.url)), timeout: 30000 },
    );
    console.log(advisors.toString());
  }
} finally {
  // A failing assertion during a test transaction must not leave waiting clients hung.
  if (clients[0]) await clients[0].query("rollback").catch(() => {});
  await Promise.all(clients.map((client) => client.end().catch(() => {})));
  if (running)
    execFileSync(join(binary, "pg_ctl"), ["-D", cluster, "-m", "fast", "-w", "stop"], {
      stdio: "ignore",
    });
  console.log(`Isolated synthetic test cluster stopped; retained at ${root}`);
}
