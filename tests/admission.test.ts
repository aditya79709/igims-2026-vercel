import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { canonicalPassUrl, parsePassQr } from "../src/lib/pass-url.ts";

test("QR parser accepts only canonical issued-reference format, not personal or predictable IDs", () => {
  const token = randomUUID();
  assert.equal(parsePassQr(canonicalPassUrl(token)), token);
  assert.equal(parsePassQr(token), token);
  for (const invalid of [
    "CRB26-ABC123",
    "javascript:alert(1)",
    "x".repeat(257),
    "https://evil.test/pass/" + token,
    canonicalPassUrl(token) + "?next=evil",
    canonicalPassUrl(token) + "#a",
    "http://127.0.0.1/pass/" + token,
    "",
    "CRF1.bad.fake",
  ])
    assert.equal(parsePassQr(invalid), null);
});

test("admission SQL: real migrations, identity, approval, event scope, consumption and RLS", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort())
    await db.exec(
      (await readFile(new URL(file, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  // Freeze only the isolated admission clock; authentication still uses the real clock.
  await db.exec("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
  const owner = randomUUID(),
    staff = randomUUID(),
    other = randomUUID();
  for (const id of [owner, staff, other]) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query(
      "insert into profiles(id,email,full_name,college,year_of_study,city) values($1,$2,'Synthetic Person','Synthetic College','First Year','Patna')",
      [id, `${id}@example.invalid`],
    );
  }
  for (const event of ["event:synthetic", "event:other", "day:2026-12-18", "day:2026-12-19"])
    await db.query(
      "insert into event_staff(user_id,event_key,event_name,gate) values($1,$2,'Synthetic event','Gate A')",
      [staff, event],
    );
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  const create = async (status = "paid", group = 1) =>
    (
      await db.query<{ id: string; pass_token: string }>(
        `insert into registrations
    (user_id,full_name,email,phone,college,payment_status,group_size,selected_events,delegate_pass_included,fest_edition,registration_type)
    values($1,'Synthetic Person','test@example.invalid','9876543210','Synthetic College',$2,$3,
    '[{"id":"synthetic","name":"Synthetic Event"}]',true,'2026','Delegate + Events Pass') returning id,pass_token`,
        [owner, status, group],
      )
    ).rows[0];
  const scan = async (
    token: string | null,
    event = "event:synthetic",
    user = staff,
    gate = "Gate A",
  ) =>
    (
      await db.query<{
        value: {
          result: string;
          details?: { fullName: string; checkedInAt: string; gate: string };
        };
      }>("select redeem_admission($1,$2,$3,$4,$5) as value", [
        user,
        event,
        gate,
        token,
        hash(token ?? "invalid"),
      ])
    ).rows[0].value;
  await t.test(
    "paid issuance is idempotent, three days and event have independent entry",
    async () => {
      const r = await create();
      await db.query("select issue_registration_admissions($1)", [r.id]);
      assert.equal(
        (await db.query("select id from admission_entitlements where registration_id=$1", [r.id]))
          .rows.length,
        4,
      );
      const result = await scan(r.pass_token);
      assert.equal(result.result, "accepted");
      assert.equal(result.details?.fullName, "Synthetic Person");
      const duplicate = await scan(r.pass_token);
      assert.equal(duplicate.result, "already_used");
      assert.equal(duplicate.details?.checkedInAt, result.details?.checkedInAt);
      assert.equal((await scan(r.pass_token, "day:2026-12-18")).result, "accepted");
      assert.equal((await scan(r.pass_token, "day:2026-12-19")).result, "not_valid_today");
      await db.exec("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-19 12:00:00+05:30'::timestamptz$$");
      assert.equal((await scan(r.pass_token, "day:2026-12-19")).result, "accepted");
      await db.exec("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
    },
  );
  await t.test("invalid, missing, wrong-event and wrong-gate codes cannot admit", async () => {
    const r = await create();
    assert.equal((await scan(null)).result, "invalid_qr");
    assert.equal((await scan(randomUUID())).result, "ticket_not_found");
    assert.equal((await scan(r.pass_token, "event:other")).result, "wrong_event");
    assert.equal(
      (await scan(r.pass_token, "event:synthetic", staff, "Wrong gate")).result,
      "unauthorized",
    );
    assert.equal((await scan(r.pass_token, "event:synthetic", other)).result, "unauthorized");
  });
  await t.test("pending, failed, demo and group bookings do not admit", async () => {
    for (const status of ["pending", "failed", "test_paid"]) {
      const r = await create(status);
      assert.equal((await scan(r.pass_token)).result, "unapproved");
      assert.equal(
        (await db.query("select id from admission_entitlements where registration_id=$1", [r.id]))
          .rows.length,
        0,
      );
    }
    const group = await create("paid", 8);
    assert.equal((await scan(group.pass_token)).result, "identity_required");
  });
  await t.test("expiry, revocation, refund and token rotation invalidate admission", async () => {
    const expired = await create();
    await db.query(
      "update admission_entitlements set expires_at=now()-interval '1 second' where registration_id=$1",
      [expired.id],
    );
    assert.equal((await scan(expired.pass_token)).result, "expired");
    const revoked = await create();
    await db.query("update admission_entitlements set status='revoked' where registration_id=$1", [
      revoked.id,
    ]);
    assert.equal((await scan(revoked.pass_token)).result, "revoked");
    const refunded = await create();
    await db.query("update registrations set payment_status='refunded' where id=$1", [refunded.id]);
    assert.equal((await scan(refunded.pass_token)).result, "revoked");
    const rotated = await create();
    await db.query("update registrations set pass_token=gen_random_uuid() where id=$1", [
      rotated.id,
    ]);
    assert.equal((await scan(rotated.pass_token)).result, "ticket_not_found");
  });
  await t.test("disabled staff membership is checked on every request", async () => {
    const r = await create();
    await db.query("update event_staff set active=false where user_id=$1", [staff]);
    assert.equal((await scan(r.pass_token)).result, "unauthorized");
    await db.query("update event_staff set active=true where user_id=$1", [staff]);
  });
  await t.test("owner read isolation and browser mutation denial", async () => {
    const r = await create();
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${owner}'`);
    assert.equal(
      (await db.query("select id from admission_entitlements where registration_id=$1", [r.id]))
        .rows.length,
      4,
    );
    await assert.rejects(
      db.query("update admission_entitlements set status='revoked'"),
      /permission denied/,
    );
    await assert.rejects(scan(r.pass_token), /permission denied/);
    await assert.rejects(db.query("select * from ticket_scan_logs"), /permission denied/);
    await db.exec(`set request.jwt.claim.sub='${other}'`);
    assert.equal((await db.query("select * from admission_entitlements")).rows.length, 0);
    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from admission_entitlements"), /permission denied/);
    await db.exec("reset role");
  });
  await t.test(
    "audit records do not store raw credential; staff throttle is persistent",
    async () => {
      const r = await create();
      const logs = await db.query<{ qr_hash: string }>("select qr_hash from ticket_scan_logs");
      assert.ok(logs.rows.length > 10);
      assert.ok(logs.rows.every((log) => /^[0-9a-f]{64}$/.test(log.qr_hash)));
      let limited = false;
      for (let i = 0; i < 65; i++)
        if ((await scan(r.pass_token)).result === "rate_limited") limited = true;
      assert.equal(limited, true);
    },
  );
});
