// Operator-only: explicit complimentary QA records, no payments or messages sent.
import assert from "node:assert/strict";
import { readFile, writeFile, realpath } from "node:fs/promises";
import { parseEnv } from "node:util";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { randomUUID } from "node:crypto";
import { makeStaffPassword, hashStaffPassword } from "../src/lib/staff-password.server.ts";
import QRCode from "qrcode";

const [output, runtime, backup] = process.argv.slice(2);
assert.ok(output && runtime && backup);
const root = await realpath(process.cwd());
const dir = await realpath(output);
assert.ok(dir.startsWith("/Users/aditya/Project/Cerebrexia-Checkin-Test-") && !dir.startsWith(root));
const verification = JSON.parse(await readFile(join(backup, "verification.json"), "utf8"));
assert.ok(verification.encryptionAuthenticated && verification.checksumMatched && verification.archiveReadable);
assert.ok(Date.now() - Date.parse(verification.verifiedAt) < 3600000);
const require = createRequire(resolve(runtime, "package.json"));
const { Client } = require("pg");
const env = parseEnv(await readFile(".vercel/.env.production.local", "utf8"));
const url = new URL(env.STORAGE_POSTGRES_URL_NON_POOLING);
assert.equal(url.username, "postgres.yjlcqepuhhqxafuykbbz");
assert.equal(url.port, "5432");
url.search = "";
const db = new Client({ connectionString: url.href, ssl: { rejectUnauthorized: true,
  ca: await readFile("/Users/aditya/Project/cerebrexia-recovery-tools-VHCEkz/supabase-ca.crt", "utf8") }, connectionTimeoutMillis: 10000 });
const run = "checkin-qa-20260910";
const fixture = { run, username: "cerebrexia-test", password: makeStaffPassword(), gate: "Main Gate (Test)",
  events: [
    { id: run + "-automated", name: "TEST — Automated verification", price: 0 },
    { id: run + "-phone", name: "TEST — Phone camera", price: 0 },
  ], wrongEvent: { id: run + "-wrong", name: "TEST — Wrong-event rejection" }, committed: false };
let committed = false;
try {
  await db.connect(); await db.query("begin");
  await db.query("set local lock_timeout='5s'; set local statement_timeout='20s'; set local idle_in_transaction_session_timeout='45s'");
  assert.equal((await db.query("select pg_try_advisory_xact_lock(hashtext($1)) ok", [run])).rows[0].ok, true);
  assert.equal((await db.query("select id from public.staff_accounts where username=$1", [fixture.username])).rowCount, 0, "Test account already exists; inspect it instead of resetting");
  assert.equal((await db.query("select id from public.registrations where client_fingerprint=$1", [run])).rowCount, 0, "Test records already exist; do not duplicate");
  const owner = (await db.query("select p.id,p.email from public.profiles p join auth.users u on u.id=p.id where lower(p.email)='kradi7970@gmail.com' and u.email_confirmed_at is not null")).rows[0];
  assert.ok(owner, "Verified organiser profile is required");
  fixture.ownerId = owner.id;
  const passwordHash = await hashStaffPassword(fixture.password);
  fixture.staffId = (await db.query("select public.admin_manage_staff($1,'create',null,$2::jsonb) id", [run,
    JSON.stringify({ username: fixture.username, displayName: "TEST — Check-in Coordinator", hash: passwordHash })])).rows[0].id;
  for (const event of [...fixture.events, fixture.wrongEvent]) {
    await db.query("select public.admin_manage_staff($1,'assign',$2,$3::jsonb)", [run, fixture.staffId,
      JSON.stringify({ eventKey: "event:" + event.id, eventName: event.name, gate: fixture.gate })]);
  }
  // QA entitlements are event-only. They grant no December festival-day admission.
  for (const [key, name, size] of [["single", "TEST — Phone QR Participant", 1], ["group", "TEST — Two Participant Group", 2]]) {
    fixture[key] = (await db.query(`insert into public.registrations
      (user_id,full_name,email,college,registration_type,group_size,payment_status,payment_method,amount_due,
       discount_amount,delegate_pass_included,selected_events,fest_edition,paid_at,client_fingerprint,booking_intent_id,notes)
      values($1,$2,$3,'CEREBREXIA organiser test','Event Participant Pass',$4,'paid','not_required',0,0,false,$5::jsonb,
       '2026',now(),$6,$7,'Authorised complimentary QA pass. No money received. TEST gates only; not valid for festival admission.')
      returning id,delegate_id,pass_token`, [owner.id, name, owner.email, size, JSON.stringify(fixture.events), run, randomUUID()])).rows[0];
  }
  // Cancel only these new QA emails inside the same transaction, before any worker can see them.
  await db.query("update public.registration_notification_outbox set status='cancelled', last_error='Organiser QR test: email intentionally not requested.', locked_at=null, processing_token=null where registration_id=any($1::uuid[]) and status='pending'", [[fixture.single.id, fixture.group.id]]);
  assert.equal((await db.query("select id from public.registration_notification_outbox where registration_id=any($1::uuid[]) and status<>'cancelled'", [[fixture.single.id, fixture.group.id]])).rowCount, 0);
  const roster = [{ fullName: "TEST — Group Participant One", college: "CEREBREXIA organiser test" }, { fullName: "TEST — Group Participant Two", college: "CEREBREXIA organiser test" }];
  await db.query("select public.save_group_roster($1,$2,0,$3::jsonb)", [fixture.group.delegate_id, owner.id, JSON.stringify(roster)]);
  await db.query("select public.approve_group_roster($1,$2,1)", [run, fixture.group.delegate_id]);
  const readRoster = async () => (await db.query("select public.group_roster_view($1,$2) data", [fixture.group.delegate_id, owner.id])).rows[0].data;
  const first = await readRoster();
  await db.query("select public.approve_group_roster($1,$2,1)", [run, fixture.group.delegate_id]);
  assert.deepEqual(await readRoster(), first, "Repeated group approval must preserve IDs and tokens");
  fixture.members = first.members;
  assert.equal(new Set(fixture.members.map(m => m.passToken)).size, 2);
  await db.query("insert into public.admin_audit_log(action,target_type,target_id,details) values('staff.qa_setup','registration',$1,$2::jsonb)", [fixture.group.delegate_id,
    JSON.stringify({ run, complimentary: true, amountReceived: 0, emailsSuppressed: true, bookings: [fixture.single.delegate_id, fixture.group.delegate_id] })]);
  await writeFile(join(dir, "private-fixture.json"), JSON.stringify(fixture, null, 2), { flag: "wx", mode: 0o600 });
  await db.query("commit"); committed = true;
  fixture.committed = true;
  await writeFile(join(dir, "private-fixture.json"), JSON.stringify(fixture, null, 2), { mode: 0o600 });
  await writeFile(join(dir, "team-login.txt"), `PRIVATE — CEREBREXIA CHECK-IN TEST\n\nUsername: ${fixture.username}\nPassword: ${fixture.password}\n\nUse the HTTPS test-preview scanner link supplied in this task.\nChoose TEST — Phone camera / Main Gate (Test).\nThis account has no access to festival gates or real attendee entries.\nYour existing raj79 login is unchanged.\n`, { flag: "wx", mode: 0o600 });
  const passes = [{ name: "TEST — Phone QR Participant", delegateId: fixture.single.delegate_id, passToken: fixture.single.pass_token }, ...fixture.members];
  const cards = await Promise.all(passes.map(async p => {
    const url = "https://www.cognitoresources.in.net/pass/" + p.passToken;
    const qr = await QRCode.toDataURL(url, { width: 660, margin: 4, errorCorrectionLevel: "H" });
    return `<article><span class="badge">COMPLIMENTARY TEST · ₹0</span><h2>${p.name || p.fullName}</h2><p class="id">${p.delegateId}</p><img src="${qr}" width="330" height="330" alt="Test participant QR"><p>Choose <strong>TEST — Phone camera</strong> in the scanner.</p><p>First scan: Entry accepted.<br>Second scan: Already checked in.</p><details><summary>Manual QR link</summary><code>${url}</code></details></article>`;
  }));
  await writeFile(join(dir, "test-passes.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CEREBREXIA — Private QR Test</title><style>*{box-sizing:border-box}body{margin:0;background:#0d0d0f;color:#f5f2ed;font:16px/1.6 system-ui;padding:clamp(18px,4vw,60px)}header{max-width:900px;margin:0 auto 35px}h1{font-size:clamp(28px,4vw,44px);line-height:1.2}p{color:#bab6be}main{max-width:1200px;margin:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:24px}article{background:#15151b;border:1px solid #65323a;border-radius:24px;padding:24px;text-align:center}h2{font-size:21px}img{display:block;width:100%;max-width:330px;height:auto;margin:22px auto;border-radius:8px}.badge{font-size:12px;color:#ff8791;letter-spacing:.08em}.id{font-family:monospace;color:#d6bc86}code{display:block;overflow-wrap:anywhere;font-size:12px}summary{cursor:pointer;color:#f5f2ed}</style><header><p>CEREBREXIA 2026 · ORGANISER TEST</p><h1>Check the gate experience.</h1><p>Keep this page on your laptop. Open the HTTPS test scanner on your phone, sign in using the private login file, choose <strong>TEST — Phone camera</strong>, and allow camera access. These QR codes are for test gates only; they grant no festival entry. Each group member has their own QR.</p></header><main>${cards.join("")}</main></html>`, { flag: "wx", mode: 0o600 });
  console.log(JSON.stringify({ output: dir, staffCreated: true, testBookings: 2, individualGroupPasses: 2, groupDelegate: fixture.group.delegate_id, emailsQueuedForSending: 0, moneyCharged: 0 }));
} catch (error) {
  if (!committed) await db.query("rollback").catch(() => {});
  console.error("QA setup:", committed ? "committed; inspect private recovery file before retry" : "rolled back", error.code || error.message);
  process.exitCode = 1;
} finally { await db.end(); }
