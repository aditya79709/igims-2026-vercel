import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

// Actual project SQL against an ephemeral Postgres engine. No Supabase, real
// users, provider calls or secrets. This tests database contracts, NOT real
// payment verification or simultaneous multi-connection production load.
test("registration, coupons and notification lifecycle using all migrations", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
  `);
  const migrations = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort()) {
    const sql = await readFile(new URL(name, migrations), "utf8");
    // PGlite has core gen_random_uuid(); no project SQL uses pgcrypto methods.
    // The unavailable extension loader is the only statement omitted.
    await db.exec(sql.replace("create extension if not exists pgcrypto;", ""));
  }
  const user = randomUUID();
  const other = randomUUID();
  for (const id of [user, other]) {
    await db.query("insert into auth.users(id) values ($1)", [id]);
    await db.query(
      `insert into profiles (id,email,full_name,college,year_of_study,city)
      values ($1,$2,'Synthetic Delegate','Synthetic College','First Year','Patna')`,
      [id, `${id}@example.invalid`],
    );
  }
  await t.test(
    "all private tables use forced RLS and privileged RPCs reject browser roles",
    async () => {
      const { rows: unprotected } = await db.query(`select relname from pg_class c
      join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'
      and c.relkind='r' and (not c.relrowsecurity or not c.relforcerowsecurity)`);
      assert.deepEqual(unprotected, []);
      const { rows: exposed } = await db.query(`select proname from pg_proc p
      join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef
      and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))`);
      assert.deepEqual(exposed, []);
      assert.equal(
        (
          await db.query(
            "select indexname from pg_indexes where indexname='coupon_redemptions_user_id_idx'",
          )
        ).rows.length,
        1,
      );
    },
  );

  await t.test(
    "registration and admin throttles enforce limits and recover after their window",
    async () => {
      for (const [fn, table] of [
        ["consume_registration_submit_attempt", "registration_submit_attempts"],
        ["consume_admin_login_attempt", "admin_login_attempts"],
      ]) {
        const fingerprint = createHash("sha256").update(randomUUID()).digest("hex");
        const consume = async (value = fingerprint) =>
          (await db.query<{ allowed: boolean }>(`select ${fn}($1,600,3) as allowed`, [value]))
            .rows[0].allowed;
        assert.equal(await consume("not-a-fingerprint"), false);
        for (let index = 0; index < 3; index++) assert.equal(await consume(), true);
        assert.equal(await consume(), false);
        await db.query(
          `update ${table} set window_started_at=now()-interval '11 minutes',
        blocked_until=now()-interval '1 second' where fingerprint=$1`,
          [fingerprint],
        );
        assert.equal(await consume(), true);
      }
    },
  );

  await t.test(
    "sponsor enquiries save once, enforce consent, throttle and stay private",
    async () => {
      const fingerprint = createHash("sha256").update(randomUUID()).digest("hex");
      const intent = randomUUID();
      const submit = async (submission = intent, consent = true, fp = fingerprint) =>
        (
          await db.query<{ id: string }>(
            `select submit_sponsor_inquiry(
        'Synthetic Partner','Synthetic Contact','sponsor@example.invalid','9876543210',
        'event',null,'Synthetic inquiry for isolated testing.',$1,$2,$3) as id`,
            [consent, fp, submission],
          )
        ).rows[0].id;
      const id = await submit();
      assert.equal(await submit(), id);
      await submit(randomUUID());
      await submit(randomUUID());
      await assert.rejects(submit(randomUUID()), /sponsor_rate_limit/);
      await assert.rejects(
        submit(randomUUID(), false, "a".repeat(64)),
        /sponsor_inquiries_consent_check/,
      );
      assert.equal(
        (await db.query("select id from sponsor_inquiries where submission_intent_id=$1", [intent]))
          .rows.length,
        1,
      );
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`set role ${role}`);
        try {
          await assert.rejects(submit(), /permission denied/);
          await assert.rejects(db.query("select * from sponsor_inquiries"), /permission denied/);
        } finally {
          await db.exec("reset role");
        }
      }
    },
  );
  type Registration = {
    id: string;
    delegate_id: string;
    pass_token: string;
    booking_intent_id: string;
    payment_status: string;
    payment_method: string;
    amount_due: number;
    razorpay_order_id: string | null;
  };
  const registration = async (owner = user, intent = randomUUID()) => {
    const { rows } = await db.query<Registration>(
      `insert into registrations
      (user_id,booking_intent_id,full_name,email,phone,college,amount_due,payment_method)
      values ($1,$2,'Synthetic Delegate',$3,'9876543210','Synthetic College',1199,'razorpay')
      returning *`,
      [owner, intent, `${owner}@example.invalid`],
    );
    return rows[0];
  };
  const getRegistration = async (id: string) =>
    (await db.query<Registration>("select * from registrations where id=$1", [id])).rows[0];
  const coupon = async (percent = 100, limit = 10, perUser = 10) => {
    const hash = createHash("sha256").update(randomUUID()).digest("hex");
    await db.query(
      `insert into coupons
      (code_hash,code_hint,display_name,discount_type,discount_value,ends_at,usage_limit,per_user_limit)
      values ($1,'SYN••','Synthetic coupon','percent',$2,now()+interval '1 day',$3,$4)`,
      [hash, percent, limit, perUser],
    );
    return hash;
  };
  const reserve = (id: string, hash: string, owner = user, subtotal = 1199) =>
    db.query<{ amount_due: number; discount_amount: number; redemption_id: string }>(
      "select * from reserve_registration_coupon($1,$2,$3,$4)",
      [id, owner, hash, subtotal],
    );
  const confirm = (id: string, owner = user) =>
    db.query("select confirm_complimentary_registration($1,$2)", [id, owner]);
  const jobs = async (id: string) =>
    (
      await db.query<{
        id: string;
        kind: string;
        status: string;
        source: string;
        dedupe_key: string;
        attempt_count: number;
        processing_token: string | null;
      }>(
        "select * from registration_notification_outbox where registration_id=$1 order by kind,id",
        [id],
      )
    ).rows;

  await t.test(
    "100% coupon confirms once, preserves QR/Delegate ID and enqueues exactly two original jobs",
    async () => {
      const r = await registration();
      const hash = await coupon();
      const first = (await reserve(r.id, hash)).rows[0];
      assert.equal(first.amount_due, 0);
      assert.equal(first.discount_amount, 1199);
      assert.equal((await reserve(r.id, hash)).rows[0].redemption_id, first.redemption_id);
      assert.equal((await jobs(r.id)).length, 0);
      await confirm(r.id);
      await confirm(r.id);
      await db.query("select ensure_registration_notification_jobs($1)", [r.id]);
      const saved = await getRegistration(r.id);
      assert.equal(saved.payment_status, "paid");
      assert.equal(saved.payment_method, "not_required");
      assert.equal(saved.razorpay_order_id, null);
      assert.equal(saved.delegate_id, r.delegate_id);
      assert.equal(saved.pass_token, r.pass_token);
      assert.deepEqual(
        (await jobs(r.id)).map((job) => job.kind),
        ["admin_registration", "delegate_confirmation"],
      );
      assert.ok((await jobs(r.id)).every((job) => job.source === "complimentary_coupon"));
      const redemption = await db.query<{ status: string }>(
        "select status from coupon_redemptions where registration_id=$1",
        [r.id],
      );
      assert.equal(redemption.rows[0].status, "redeemed");
    },
  );

  await t.test(
    "wrong account, missing coupon and tampered zero amount cannot confirm",
    async () => {
      const r = await registration();
      const hash = await coupon();
      await assert.rejects(reserve(r.id, hash, other), /coupon_registration_not_editable/);
      await db.query("update registrations set amount_due=0 where id=$1", [r.id]);
      await assert.rejects(confirm(r.id), /complimentary/);
      await reserve(r.id, hash);
      await assert.rejects(confirm(r.id, other), /complimentary/);
      assert.equal((await jobs(r.id)).length, 0);
      assert.equal((await getRegistration(r.id)).payment_status, "pending");
    },
  );

  await t.test(
    "disabled, expired, future and minimum-subtotal coupons are rejected at reservation",
    async () => {
      for (const change of [
        "is_active=false",
        "is_active=false,ends_at=now()-interval '1 second'",
        "starts_at=now()+interval '1 hour'",
        "minimum_subtotal=2000",
      ]) {
        const r = await registration();
        const hash = await coupon();
        await db.query(`update coupons set ${change} where code_hash=$1`, [hash]);
        await assert.rejects(reserve(r.id, hash), /coupon_not_available/);
        assert.equal((await jobs(r.id)).length, 0);
      }
    },
  );

  await t.test(
    "100% coupon needs an expiry and rechecks availability at final confirmation",
    async () => {
      const r = await registration();
      const hash = await coupon();
      await assert.rejects(
        db.query("update coupons set ends_at=null where code_hash=$1", [hash]),
        /complimentary_coupon/,
      );
      await assert.rejects(
        db.query("update coupons set ends_at=now()+interval '40 days' where code_hash=$1", [hash]),
        /complimentary_coupon/,
      );
      await reserve(r.id, hash);
      await db.query("update coupons set is_active=false where code_hash=$1", [hash]);
      await assert.rejects(confirm(r.id), /complimentary/);
      assert.equal((await jobs(r.id)).length, 0);
    },
  );

  await t.test(
    "coupon capacity, per-user limits and duplicate booking intents are enforced",
    async () => {
      const first = await registration();
      const second = await registration(other);
      const hash = await coupon(100, 1);
      await reserve(first.id, hash);
      await reserve(first.id, hash); // Owner can retry the last available reservation.
      await assert.rejects(reserve(second.id, hash, other), /coupon_not_available/);
      await assert.rejects(
        registration(user, first.booking_intent_id),
        /registrations_user_edition_intent_unique/,
      );
      const limited = await coupon(100, 10, 1);
      const r1 = await registration();
      const r2 = await registration();
      await reserve(r1.id, limited);
      await assert.rejects(reserve(r2.id, limited), /coupon_not_available/);
      assert.notEqual(first.delegate_id, second.delegate_id);
      assert.notEqual(first.pass_token, second.pass_token);
    },
  );

  await t.test("existing Razorpay order price cannot be replaced with a free coupon", async () => {
    const r = await registration();
    const hash = await coupon();
    await db.query("update registrations set razorpay_order_id=$2 where id=$1", [
      r.id,
      `order_${randomUUID().replaceAll("-", "")}`,
    ]);
    await assert.rejects(reserve(r.id, hash), /coupon_pricing_locked/);
    assert.equal((await getRegistration(r.id)).amount_due, 1199);
    assert.equal((await jobs(r.id)).length, 0);
  });

  await t.test(
    "percentage and fixed discounts use backend rounding and non-complimentary floor",
    async () => {
      const amount = async (type: string, value: number, max: number | null) =>
        (
          await db.query<{ discount: number }>(
            "select calculate_coupon_discount($1,$2,$3,1199) as discount",
            [type, value, max],
          )
        ).rows[0].discount;
      assert.equal(await amount("percent", 10, null), 119);
      assert.equal(await amount("percent", 50, 200), 200);
      assert.equal(await amount("fixed", 5000, null), 1198);
      assert.equal(await amount("percent", 100, null), 1199);
    },
  );

  await t.test(
    "pending/failed/abandoned checkout has no confirmation; verified state transition is idempotent",
    async () => {
      const r = await registration();
      await db.query("update registrations set payment_status='failed' where id=$1", [r.id]);
      await db.query("select ensure_registration_notification_jobs($1)", [r.id]);
      assert.equal((await jobs(r.id)).length, 0);
      const abandoned = await registration();
      await db.query("select ensure_registration_notification_jobs($1)", [abandoned.id]);
      assert.equal((await jobs(abandoned.id)).length, 0);
      // Simulate the trusted server's post-verification transition, not a provider charge.
      await db.query(
        "update registrations set payment_status='paid',paid_at=now(),razorpay_payment_id='pay_synthetic' where id=$1",
        [r.id],
      );
      await db.query("update registrations set payment_status='paid' where id=$1", [r.id]);
      await db.query("select ensure_registration_notification_jobs($1)", [r.id]);
      assert.equal((await jobs(r.id)).length, 2);
    },
  );

  await t.test(
    "temporary email failure is reclaimable without cancelling payment or changing dedupe key",
    async () => {
      const r = await registration();
      await reserve(r.id, await coupon());
      await confirm(r.id);
      const token = randomUUID();
      await db.query("select * from claim_registration_notification_jobs($1,2,$2,null)", [
        token,
        r.id,
      ]);
      const original = await jobs(r.id);
      assert.ok(original.every((job) => job.status === "processing" && job.attempt_count === 1));
      assert.equal(
        (
          await db.query("select * from claim_registration_notification_jobs($1,2,$2,null)", [
            randomUUID(),
            r.id,
          ])
        ).rows.length,
        0,
      );
      await db.query(
        `update registration_notification_outbox set status='failed',next_attempt_at=now(),
      processing_token=null,locked_at=null,last_error='Synthetic transient failure'
      where registration_id=$1 and processing_token=$2`,
        [r.id, token],
      );
      await db.query("select * from claim_registration_notification_jobs($1,2,$2,null)", [
        randomUUID(),
        r.id,
      ]);
      const retried = await jobs(r.id);
      assert.deepEqual(
        retried.map((job) => job.dedupe_key),
        original.map((job) => job.dedupe_key),
      );
      assert.ok(retried.every((job) => job.status === "processing" && job.attempt_count === 2));
      assert.equal((await getRegistration(r.id)).payment_status, "paid");
    },
  );

  await t.test(
    "resend is owner-scoped and rate-limited, with unchanged pass identity",
    async () => {
      const r = await registration();
      await reserve(r.id, await coupon());
      await confirm(r.id);
      const resend = (owner: string) =>
        db.query("select request_delegate_confirmation_resend($1,$2,'2026')", [
          owner,
          r.delegate_id,
        ]);
      await assert.rejects(resend(other), /confirmation_resend_not_available/);
      await assert.rejects(resend(user), /confirmation_resend_rate_limited/);
      await db.query(
        "update registrations set confirmation_email_last_requested_at=now()-interval '11 minutes' where id=$1",
        [r.id],
      );
      await resend(user);
      await assert.rejects(resend(user), /confirmation_resend_rate_limited/);
      assert.equal((await jobs(r.id)).length, 3);
      assert.equal((await getRegistration(r.id)).pass_token, r.pass_token);
      assert.equal((await getRegistration(r.id)).delegate_id, r.delegate_id);
    },
  );

  await t.test(
    "refund revokes backend validity and cancels queued confirmation delivery",
    async () => {
      const r = await registration();
      await reserve(r.id, await coupon());
      await confirm(r.id);
      await db.query("update registrations set payment_status='refunded' where id=$1", [r.id]);
      assert.equal((await getRegistration(r.id)).payment_status, "refunded");
      assert.ok((await jobs(r.id)).every((job) => job.status === "cancelled"));
      await assert.rejects(confirm(r.id), /complimentary/);
      await db.query("select ensure_registration_notification_jobs($1)", [r.id]);
      assert.equal((await jobs(r.id)).length, 2);
    },
  );

  await t.test(
    "public and authenticated clients cannot confirm, edit payment or inspect other users",
    async () => {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
      await db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify({
          sub: user,
          email: `${user}@example.invalid`,
          app_metadata: { provider: "google" },
        }),
      ]);
      const r = await registration();
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`set role ${role}`);
        try {
          await assert.rejects(confirm(r.id), /permission denied/);
          await assert.rejects(
            db.query("update registrations set payment_status='paid' where id=$1", [r.id]),
            /permission denied/,
          );
          await assert.rejects(db.query("select * from coupons"), /permission denied/);
          await assert.rejects(
            db.query("select * from registration_notification_outbox"),
            /permission denied/,
          );
          await assert.rejects(
            db.query("select * from registrations where user_id=$1", [other]),
            /permission denied/,
          );
          if (role === "authenticated") {
            assert.equal(
              (await db.query("select * from profiles where id=$1", [other])).rows.length,
              0,
            );
            assert.equal(
              (await db.query("select * from profiles where id=$1", [user])).rows.length,
              1,
            );
            await assert.rejects(
              db.query("update profiles set full_name='Forged name' where id=$1", [user]),
              /permission denied/,
            );
          }
        } finally {
          await db.exec("reset role");
        }
      }
    },
  );
});
