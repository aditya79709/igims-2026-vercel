import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("daily QR admission: IST boundaries, all redemption paths, attribution and private status", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  let historical: {id: string; pass_token: string} | undefined;
  for (const file of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort()) {
    if (file === "20261022191755_daily_admission_qr.sql") {
      historical = (await db.query<{id: string; pass_token: string}>(`insert into registrations
        (full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition,selected_events)
        values('Historical fixture','history@example.invalid','9876543210','College','paid',true,'2026','[]') returning id,pass_token`)).rows[0];
      await db.query("update admission_entitlements set status='used',checked_in_at='2026-12-18 12:00+05:30',checked_in_gate='Original gate' where registration_id=$1 and event_key='day:2026-12-18'", [historical.id]);
      await db.query("delete from admission_entitlements where registration_id=$1 and status='issued'", [historical.id]);
    }
    await db.exec(
      (await readFile(new URL(file, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  }
  await t.test("migration fills missing historical days without resetting a QR or accepted entry", async () => {
    assert.ok(historical);
    const rows = (await db.query<{status:string; checked_in_gate:string|null}>("select status,checked_in_gate from admission_entitlements where registration_id=$1 order by event_key", [historical.id])).rows;
    assert.deepEqual(rows.map(r => r.status), ['used','issued','issued']);
    assert.equal(rows[0].checked_in_gate, 'Original gate');
    assert.equal((await db.query<{pass_token:string}>("select pass_token from registrations where id=$1", [historical.id])).rows[0].pass_token, historical.pass_token);
  });
  // Test-only replacement in an isolated database, never a caller-controlled production clock.
  const clock = async (iso: string) => {
    const timestamp = new Date(iso).toISOString();
    await db.exec(
      `create or replace function public.admission_clock() returns timestamptz language sql volatile security invoker set search_path=public,pg_temp as $$select '${timestamp}'::timestamptz$$;`,
    );
  };
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  const value = async (sql: string, args: unknown[] = []) =>
    (await db.query<{ v: any }>(sql, args)).rows[0]?.v;
  const owner = randomUUID(),
    legacy = randomUUID(),
    other = randomUUID();
  for (const id of [owner, legacy, other]) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query(
      "insert into profiles(id,email,full_name,college,year_of_study,city) values($1,$2,'Test Owner','College','First Year','Patna')",
      [id, id + "@example.invalid"],
    );
  }
  const staff = [randomUUID(), randomUUID()];
  const sessions = staff.map((id) => hash(id));
  for (let i = 0; i < 2; i++) {
    await db.query(
      "insert into staff_accounts(id,username,display_name,password_hash) values($1,$2,$3,'scrypt$staff1$synthetic-only')",
      [staff[i], "gate-" + i, "Scanner " + (i + 1)],
    );
    await value("select start_staff_session($1,'scrypt$staff1$synthetic-only',$2) v", [
      staff[i],
      sessions[i],
    ]);
    for (const day of [18, 19, 20]) {
      await db.query(
        "insert into staff_assignments(staff_id,event_key,event_name,gate) values($1,$2,'Festival day',$3)",
        [staff[i], "day:2026-12-" + day, "Gate " + (i + 1)],
      );
    }
  }
  for (const day of [18, 19, 20])
    await db.query(
      "insert into event_staff(user_id,event_key,event_name,gate) values($1,$2,'Festival day','Gate 1')",
      [legacy, "day:2026-12-" + day],
    );
  let serial = 0;
  const registration = async (group = 1) =>
    (
      await db.query<{ id: string; pass_token: string; delegate_id: string }>(
        `insert into registrations(user_id,full_name,email,phone,college,payment_status,group_size,selected_events,delegate_pass_included,fest_edition,delegate_id,registration_type)
    values($1,'Test Owner','test@example.invalid','9876543210','College','paid',$2,'[]',true,'2026',$3,'Three-Day Delegate Pass') returning id,pass_token,delegate_id`,
        [owner, group, "CRB26-" + String(++serial).padStart(6, "0")],
      )
    ).rows[0];
  const scan = (path: string, token: string, day = 18, scanner = 0) =>
    path === "legacy"
      ? value("select redeem_admission($1,$2,'Gate 1',$3,$4) v", [
          legacy,
          "day:2026-12-" + day,
          token,
          hash(token),
        ])
      : value(
          `select ${path === "single" ? "redeem_single_staff_admission" : "redeem_staff_admission"}($1,$2,$3,$4,$5) v`,
          [sessions[scanner], "day:2026-12-" + day, "Gate " + (scanner + 1), token, hash(token)],
        );
  for (const path of ["legacy", "single", "group"])
    await t.test(path + " rejects early/late dates and preserves each day's entry", async () => {
      const r = await registration(path === "group" ? 2 : 1);
      let token = r.pass_token,
        delegate = r.delegate_id;
      if (path === "group") {
        await db.query("select save_group_roster($1,$2,0,$3)", [
          delegate,
          owner,
          JSON.stringify([
            { fullName: "Member One", college: "College" },
            { fullName: "Member Two", college: "College" },
          ]),
        ]);
        await db.query("select approve_group_roster('test-admin',$1,1)", [delegate]);
        const roster = await value("select group_roster_view($1,$2) v", [delegate, owner]);
        token = roster.members[0].passToken;
        delegate = roster.members[0].delegateId;
      }
      await clock("2026-12-17T18:29:59Z"); // 17 Dec 23:59:59 IST
      assert.equal((await scan(path, token)).result, "not_valid_today");
      await clock("2026-12-17T18:30:00Z"); // 18 Dec 00:00 IST
      const accepted = await scan(path, token);
      assert.equal(accepted.result, "accepted");
      const duplicate = await scan(path, token, 18, path === "legacy" ? 0 : 1);
      assert.equal(duplicate.result, "already_used");
      assert.equal(duplicate.details.gate, "Gate 1");
      assert.equal(duplicate.details.checkedInAt, accepted.details.checkedInAt);
      assert.equal(duplicate.details.checkedInBy, path === "legacy" ? "Test Owner" : "Scanner 1");
      assert.equal((await scan(path, token, 19)).result, "not_valid_today");
      await clock("2026-12-18T18:29:59Z");
      assert.equal((await scan(path, token)).result, "already_used");
      await clock("2026-12-18T18:30:00Z"); // 19th, no 5am grace for yesterday
      assert.equal((await scan(path, token)).result, "not_valid_today");
      assert.equal((await scan(path, token, 19)).result, "accepted");
      await clock("2026-12-19T18:30:00Z");
      assert.equal((await scan(path, token, 20)).result, "accepted");
      await clock("2026-12-20T18:30:00Z");
      assert.equal((await scan(path, token, 20)).result, "not_valid_today");
      const snapshot = await value("select pass_admission_days($1,$2) v", [owner, delegate]);
      assert.deepEqual(
        snapshot.days.map((d: any) => d.date),
        ["2026-12-18", "2026-12-19", "2026-12-20"],
      );
      assert.ok(snapshot.days.every((d: any) => d.status === "checked_in" && d.gate === "Gate 1"));
      assert.equal(await value("select pass_admission_days($1,$2) v", [other, delegate]), null);
      assert.ok(!JSON.stringify(snapshot).includes(token));
      const logs = await value(
        "select admin_scan_page_filtered(1,'','2026-12-18','Gate 2',null,$1) v",
        [delegate],
      );
      if (path !== "legacy") {
        assert.equal(logs.total, 1);
        assert.equal(logs.records[0].staffName, "Scanner 2");
        assert.equal(logs.records[0].originalStaffName, "Scanner 1");
        assert.equal(logs.records[0].originalGate, "Gate 1");
      }
    });
  await t.test(
    "day status is read-only and browser roles cannot call privileged functions",
    async () => {
      const r = await registration();
      await clock("2026-12-18T06:30:00Z");
      const before = await value("select count(*)::int v from ticket_scan_logs");
      const snapshot = await value("select pass_admission_days($1,$2) v", [owner, r.delegate_id]);
      assert.deepEqual(
        snapshot.days.map((d: any) => d.status),
        ["available", "upcoming", "upcoming"],
      );
      assert.equal(await value("select count(*)::int v from ticket_scan_logs"), before);
      await db.query("update registrations set payment_status='refunded' where id=$1", [r.id]);
      assert.ok(
        (await value("select pass_admission_days($1,$2) v", [owner, r.delegate_id])).days.every(
          (d: any) => d.status === "revoked",
        ),
      );
      for (const role of ["anon", "authenticated"]) {
        await db.exec("set role " + role);
        await assert.rejects(
          value("select pass_admission_days($1,$2) v", [owner, r.delegate_id]),
          /permission denied/,
        );
        await assert.rejects(
          value("select admin_scan_page_filtered(1,'',null,'',null,'') v"),
          /permission denied/,
        );
        await assert.rejects(value("select admission_clock() v"), /permission denied/);
        await db.exec("reset role");
      }
    },
  );
});
