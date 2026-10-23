import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { eventCatalogue } from "../src/data/eventCatalogue.ts";
import type { GroupRoster } from "../src/lib/group-roster-types.ts";
import type { ScanLogPage, StaffIdentity, StaffRow } from "../src/lib/staff-types.ts";
import {
  hashStaffPassword,
  verifyStaffPassword,
  makeStaffPassword,
} from "../src/lib/staff-password.server.ts";

test("staff passwords are independently salted; wrong/admin/malformed hashes cannot sign in", async () => {
  const password = makeStaffPassword();
  assert.ok(password.length >= 24);
  const [one, two] = await Promise.all([hashStaffPassword(password), hashStaffPassword(password)]);
  assert.notEqual(one, two);
  assert.equal(await verifyStaffPassword(password, one), true);
  assert.equal(await verifyStaffPassword("wrong", one), false);
  assert.equal(await verifyStaffPassword(password, "scrypt$admin$bad"), false);
  assert.equal(await verifyStaffPassword("x".repeat(201), one), false);
});

test("staff and group SQL: migrated database, sessions, authorization, roster and QR lifecycle", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort())
    await db.exec(
      (await readFile(new URL(f, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  await db.exec("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
  const value = async <T = unknown>(sql: string, args: unknown[] = []) =>
    (await db.query<{ v: T }>(sql, args)).rows[0]?.v;
  const owner = randomUUID(),
    other = randomUUID();
  for (const id of [owner, other]) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query(
      "insert into profiles(id,email,full_name,college,year_of_study,city) values($1,$2,'Synthetic Person','College','First Year','Patna')",
      [id, id + "@example.invalid"],
    );
  }
  const pwdHash = await hashStaffPassword(makeStaffPassword());
  const manage = (action: string, id: string | null, data = {}) =>
    value<string>("select admin_manage_staff('test-admin-session',$1,$2,$3) v", [
      action,
      id,
      JSON.stringify(data),
    ]);
  const createStaff = async (username: string) => {
    const id = await manage("create", null, {
      username,
      displayName: "Test volunteer",
      hash: pwdHash,
    });
    for (const event of ["day:2026-12-18", "day:2026-12-19", "event:synthetic", "event:other"])
      await manage("assign", id, { eventKey: event, eventName: "Synthetic event", gate: "Gate A" });
    return id as string;
  };
  const sid = await createStaff("gate-a");
  const start = async (id = sid, stored = pwdHash) => {
    const digest = hash(randomUUID());
    assert.equal(await value("select start_staff_session($1,$2,$3) v", [id, stored, digest]), true);
    return digest;
  };
  let session = await start();
  const scan = (
    token: string | null,
    event = "event:synthetic",
    digest = session,
    gate = "Gate A",
  ) =>
    value<{ result: string; details?: { fullName?: string } }>(
      "select redeem_staff_admission($1,$2,$3,$4,$5) v",
      [digest, event, gate, token, hash(token ?? "invalid")],
    );
  let serial = 0;
  const registration = async (status = "paid", count = 1) =>
    (
      await db.query<{ id: string; pass_token: string; delegate_id: string }>(
        `
    insert into registrations(user_id,full_name,email,phone,college,payment_status,group_size,selected_events,delegate_pass_included,fest_edition,delegate_id,registration_type)
    values($1,'Synthetic Owner','synthetic@example.invalid','9876543210','Synthetic College',$2,$3,
      '[{"id":"synthetic","name":"Synthetic Event"}]',true,'2026',$4,'Delegate + Events Pass') returning id,pass_token,delegate_id`,
        [owner, status, count, `CRB26-${String(++serial).padStart(6, "0")}`],
      )
    ).rows[0];
  await t.test(
    "cookie token must be hashed; login rotation and idle/absolute expiry revoke access",
    async () => {
      assert.equal(await value("select staff_password_context($1) v", ["guessed"]), null);
      assert.equal(
        (await value<StaffIdentity | null>("select staff_password_context($1) v", [session]))!
          .username,
        "gate-a",
      );
      const old = session;
      session = await start();
      assert.equal(await value("select staff_password_context($1) v", [old]), null);
      await db.query("update staff_sessions set last_seen_at=now()-interval '31 minutes'");
      assert.equal(await value("select staff_password_context($1) v", [session]), null);
      session = await start();
      await db.query("update staff_sessions set expires_at=now()-interval '1 second'");
      assert.equal(await value("select staff_password_context($1) v", [session]), null);
      session = await start();
    },
  );
  await t.test(
    "paid single person: accepted once, other days independent; safe negative results",
    async () => {
      const r = await registration();
      const accepted = await scan(r.pass_token);
      assert.equal(accepted.result, "accepted");
      assert.equal(accepted.details!.fullName, "Synthetic Owner");
      assert.equal((await scan(r.pass_token)).result, "already_used");
      assert.equal((await scan(r.pass_token, "day:2026-12-18")).result, "accepted");
      for (const [token, event, digest, gate, expected] of [
        [null, "event:synthetic", session, "Gate A", "invalid_qr"],
        [randomUUID(), "event:synthetic", session, "Gate A", "ticket_not_found"],
        [r.pass_token, "event:other", session, "Gate A", "wrong_event"],
        [r.pass_token, "event:synthetic", session, "Wrong", "unauthorized"],
        [r.pass_token, "event:synthetic", hash("fake"), "Gate A", "unauthorized"],
      ]) {
        const result = await scan(token, event!, digest!, gate!);
        assert.equal(result.result, expected);
        assert.ok(!result.details?.fullName);
      }
      for (const status of ["pending", "failed", "test_paid", "refunded"]) {
        const r = await registration(status);
        assert.equal(
          (await scan(r.pass_token)).result,
          ["refunded", "cancelled"].includes(status) ? "revoked" : "unapproved",
        );
      }
      const revoked = await registration();
      await db.query(
        "update admission_entitlements set status='revoked' where registration_id=$1",
        [revoked.id],
      );
      assert.equal((await scan(revoked.pass_token)).result, "revoked");
    },
  );
  await t.test(
    "unassign, disable, reset and logout invalidate current permissions immediately",
    async () => {
      const r = await registration();
      await manage("unassign", sid, { eventKey: "event:synthetic", gate: "Gate A" });
      assert.equal((await scan(r.pass_token)).result, "unauthorized");
      await manage("assign", sid, {
        eventKey: "event:synthetic",
        eventName: "Synthetic event",
        gate: "Gate A",
      });
      await manage("state", sid, { active: false });
      assert.equal((await scan(r.pass_token)).result, "unauthorized");
      await manage("state", sid, { active: true });
      assert.equal((await scan(r.pass_token)).result, "unauthorized");
      session = await start();
      const changed = await hashStaffPassword(makeStaffPassword());
      await manage("reset", sid, { hash: changed });
      assert.equal((await scan(r.pass_token)).result, "unauthorized");
      assert.equal(
        await value("select start_staff_session($1,$2,$3) v", [sid, pwdHash, hash("new")]),
        false,
      );
      session = await start(sid, changed);
      await db.query("select end_staff_session($1)", [session]);
      assert.equal((await scan(r.pass_token)).result, "unauthorized");
      session = await start(sid, changed);
    },
  );
  await t.test(
    "group ownership, exact count, optimistic versions, explicit approval and stable credentials",
    async () => {
      const r = await registration("paid", 2);
      assert.equal((await scan(r.pass_token)).result, "identity_required");
      const people = [
        { fullName: "Test Member One", college: "College A" },
        { fullName: "Test Member Two", college: "College B" },
      ];
      const save = (actor: string, version: number, members = people) =>
        db.query("select save_group_roster($1,$2,$3,$4)", [
          r.delegate_id,
          actor,
          version,
          JSON.stringify(members),
        ]);
      const read = (actor: string | null) =>
        value<GroupRoster | null>("select group_roster_view($1,$2) v", [r.delegate_id, actor]);
      assert.equal(await read(other), null);
      await assert.rejects(save(other, 0), /paid_group_required/);
      await assert.rejects(save(owner, 0, people.slice(0, 1)), /member_count_mismatch/);
      await save(owner, 0);
      await assert.rejects(save(owner, 0), /stale_roster/);
      assert.ok((await read(owner))!.members.every((m) => m.passToken === null));
      const draft = await read(owner);
      await assert.rejects(
        db.query("select save_group_roster($1,$2,1,$3)", [r.delegate_id, owner, null]),
        /member_count_mismatch/,
      );
      await assert.rejects(
        db.query("select save_group_roster($1,$2,null,$3)", [
          r.delegate_id,
          owner,
          JSON.stringify(people),
        ]),
        /stale_roster/,
      );
      await assert.rejects(
        db.query("select approve_group_roster('test',$1,null)", [r.delegate_id]),
        /stale_roster/,
      );
      assert.deepEqual(
        await read(owner),
        draft,
        "Rejected NULL inputs preserve draft rows/version",
      );
      await assert.rejects(
        db.query("select approve_group_roster('test',$1,0)", [r.delegate_id]),
        /stale_roster/,
      );
      await db.query("select approve_group_roster('test',$1,1)", [r.delegate_id]);
      const approved = (await read(owner))!;
      assert.equal(new Set(approved.members.map((m) => m.passToken)).size, 2);
      assert.equal(new Set(approved.members.map((m) => m.delegateId)).size, 2);
      assert.ok(approved.members.every((m) => /^CRB26-G[0-9A-F]{5}$/.test(m.delegateId!)));
      await db.query("select approve_group_roster('test',$1,1)", [r.delegate_id]);
      assert.deepEqual(await read(owner), approved);
      await assert.rejects(save(owner, 1), /roster_locked/);
      const [first, second] = approved.members;
      const publicPass = await value<{ payment_status: string } & Record<string, unknown>>(
        "select member_pass_status($1) v",
        [first.passToken],
      );
      assert.equal(publicPass.payment_status, "paid");
      assert.equal(publicPass.full_name, undefined);
      assert.equal((await scan(first.passToken)).details!.fullName, people[0].fullName);
      assert.equal((await scan(first.passToken)).result, "already_used");
      assert.equal((await scan(second.passToken)).details!.fullName, people[1].fullName);
      assert.equal((await scan(second.passToken, "event:other")).result, "wrong_event");
      await db.query("update registrations set payment_status='refunded' where id=$1", [r.id]);
      assert.equal((await scan(second.passToken, "day:2026-12-19")).result, "revoked");
      assert.equal(
        (
          await value<{ payment_status: string }>("select member_pass_status($1) v", [
            first.passToken,
          ])
        ).payment_status,
        "invalid",
      );
      assert.ok((await read(owner))!.members.every((m) => m.passToken === null));
      assert.equal(
        (await value<ScanLogPage>("select admin_scan_page(1,'event:synthetic') v")).records.some(
          (log) => log.delegateId === first.delegateId,
        ),
        true,
      );
    },
  );
  await t.test(
    "persistent throttles, bounded cleanup and secret-free admin projections",
    async () => {
      const key = hash("limit");
      for (let i = 0; i < 8; i++)
        assert.equal(await value("select consume_staff_attempt($1,8,900) v", [key]), true);
      assert.equal(await value("select consume_staff_attempt($1,8,900) v", [key]), false);
      await db.query(
        "update staff_access_limits set window_started_at=now()-interval '2 days' where fingerprint=$1",
        [key],
      );
      assert.equal(await value("select consume_staff_attempt($1,8,900) v", [key]), true);
      const page = await value<{
        total: number;
        records: Array<StaffRow & Record<string, unknown>>;
      }>("select admin_staff_page(1,'gate') v");
      assert.equal(page.total, 1);
      assert.equal(page.records[0].password_hash, undefined);
      assert.ok(!JSON.stringify(await db.query("select * from admin_audit_log")).includes(pwdHash));
      assert.ok(
        !JSON.stringify(await db.query("select * from ticket_scan_logs")).includes(session),
      );
    },
  );
  await t.test(
    "all new tables use forced RLS, browser roles cannot access privileged tables or RPCs",
    async () => {
      const tables = [
        "staff_accounts",
        "staff_sessions",
        "staff_assignments",
        "staff_access_limits",
        "group_pass_members",
        "member_admissions",
      ];
      for (const table of tables)
        assert.equal(
          await value(
            "select relrowsecurity and relforcerowsecurity v from pg_class where oid=$1::regclass",
            [table],
          ),
          true,
        );
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`set role ${role}`);
        for (const table of tables)
          await assert.rejects(db.query(`select * from ${table}`), /permission denied/);
        for (const call of [
          "admin_staff_page(1,'')",
          "admin_scan_page(1,'')",
          "staff_login_record('gate-a')",
          "staff_password_context('fake')",
          "group_roster_view('CRB26-000001',null)",
        ])
          await assert.rejects(db.query(`select ${call}`), /permission denied/);
        await assert.rejects(scan(randomUUID()), /permission denied/);
        await db.exec("reset role");
      }
      await db.exec("set role service_role");
      assert.equal((await value<{ total: number }>("select admin_staff_page(1,'') v")).total, 1);
      await db.exec("reset role");
    },
  );
  await t.test(
    "bulk access: actual full catalogue, atomic rollback, idempotence, audit, limits and no pass bypass",
    async () => {
      const id = await manage("create", null, {
        username: "bulk-coordinator",
        displayName: "Bulk test",
        hash: pwdHash,
      });
      const entries = [
        ...[18, 19, 20].map((day) => ({
          eventKey: `day:2026-12-${day}`,
          eventName: `Festival day ${day}`,
        })),
        ...eventCatalogue.map((e) => ({ eventKey: "event:" + e.id, eventName: e.name })),
      ];
      const grant = (assignments = entries, gate = "Main Gate") =>
        manage("assign_scope", id, { scope: "all", gate, assignments });
      const assignments = async () =>
        (
          await db.query(
            "select id,event_key,gate from staff_assignments where staff_id=$1 order by event_key,gate",
            [id],
          )
        ).rows;
      await grant();
      const first = await assignments();
      assert.equal(first.length, new Set(entries.map((e) => e.eventKey)).size);
      assert.ok(first.length > 30, "The old 30-assignment cap must not prevent all-event access");
      await grant();
      assert.deepEqual(await assignments(), first);
      const audit = await value<{ scope: string; eventKeys: string[] }>(
        "select details v from admin_audit_log where action='staff.assign_scope' and target_id=$1 order by created_at desc,id desc limit 1",
        [id],
      );
      assert.equal(audit.scope, "all");
      assert.equal(audit.eventKeys.length, first.length);
      const auditsBefore = await value(
        "select count(*)::int v from admin_audit_log where target_id=$1",
        [id],
      );
      await assert.rejects(
        grant([
          { eventKey: "event:extra", eventName: "Extra" },
          { eventKey: "*", eventName: "Invalid" },
        ]),
        /invalid_assignments/,
      );
      assert.deepEqual(await assignments(), first);
      assert.equal(
        await value("select count(*)::int v from admin_audit_log where target_id=$1", [id]),
        auditsBefore,
      );
      await assert.rejects(grant([], "Main Gate"), /invalid_assignments/);
      await assert.rejects(grant(entries, "  "), /invalid_gate/);
      await assert.rejects(
        grant(
          Array.from({ length: 201 }, (_, i) => ({
            eventKey: "event:test-" + i,
            eventName: "Test",
          })),
        ),
        /invalid_assignments/,
      );
      await assert.rejects(
        grant(
          Array.from({ length: 200 }, (_, i) => ({
            eventKey: "event:limit-" + i,
            eventName: "Test",
          })),
        ),
        /assignment_limit/,
      );
      assert.deepEqual(await assignments(), first);
      const digest = await start(id);
      const r = await registration();
      assert.equal(
        (await scan(r.pass_token, "day:2026-12-18", digest, "Main Gate")).result,
        "accepted",
      );
      assert.equal(
        (await scan(r.pass_token, "day:2026-12-18", digest, "Main Gate")).result,
        "already_used",
      );
      assert.equal(
        (await scan(r.pass_token, "event:" + eventCatalogue[0].id, digest, "Main Gate")).result,
        "wrong_event",
      );
      await manage("unassign", id, { eventKey: "day:2026-12-19", gate: "Main Gate" });
      assert.equal(
        (await scan(r.pass_token, "day:2026-12-19", digest, "Main Gate")).result,
        "unauthorized",
      );
      const pending = await registration("pending");
      assert.equal(
        (await scan(pending.pass_token, "day:2026-12-18", digest, "Main Gate")).result,
        "unapproved",
      );
      await manage("state", id, { active: false });
      await assert.rejects(grant(), /staff_inactive/);
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`set role ${role}`);
        await assert.rejects(grant(), /permission denied/);
        await db.exec("reset role");
      }
    },
  );
});
