import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { parseAdminAnalytics } from "../src/lib/admin-records.ts";

test("private analytics distinguish accounts, purchases, complimentary passes and IST dates", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  // Isolated synthetic PostgreSQL only. No Supabase connection or live writes.
  await db.exec(`
    begin;
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, created_at timestamptz, last_sign_in_at timestamptz);
    create table public.profiles (id uuid primary key);
    create table public.registrations (
      id uuid primary key, user_id uuid, created_at timestamptz, paid_at timestamptz,
      payment_status text, payment_method text, amount_due integer
    );
    create table public.registration_notification_outbox (status text, delivery_state text);
    insert into auth.users
      select md5(n::text)::uuid, now() - interval '50 days', null
      from generate_series(1, 1200) n;
    insert into public.profiles values (md5('1')::uuid);
    insert into public.registrations
      select md5('old' || n)::uuid, md5('1')::uuid, now() - interval '50 days', null,
        'pending', 'razorpay', 1000 from generate_series(1, 1200) n;
    with boundary as (
      select (((now() at time zone 'Asia/Kolkata')::date - 1)::timestamp
        at time zone 'Asia/Kolkata') as midnight
    ) insert into auth.users values
      (md5('boundary-before')::uuid, (select midnight from boundary) - interval '1 minute', null),
      (md5('boundary-after')::uuid, (select midnight from boundary) + interval '1 minute', now());
    with boundary as (
      select (((now() at time zone 'Asia/Kolkata')::date - 1)::timestamp
        at time zone 'Asia/Kolkata') as midnight
    ) insert into public.registrations
      select md5(name)::uuid, case when person is null then null else md5(person)::uuid end,
        midnight + offset_minutes * interval '1 minute',
        case when name = 'undated' then null else midnight + offset_minutes * interval '1 minute' end,
        status, method, amount
      from boundary cross join (values
        ('purchase-before','1',-1,'paid','razorpay',1000),
        ('purchase-after','1',1,'paid','cash',500),
        ('complimentary','2',1,'paid','not_required',0),
        ('demo','3',1,'test_paid','not_required',9999),
        ('pending','4',1,'pending','razorpay',800),
        ('failed','4',1,'failed','razorpay',800),
        ('orphan',null,1,'paid','cash',250),
        ('undated','5',1,'paid','razorpay',700)
      ) as fixture(name,person,offset_minutes,status,method,amount);
    insert into public.registration_notification_outbox
      select 'failed', 'bounced' from generate_series(1, 180);
    insert into public.registration_notification_outbox values
      ('pending','untracked'), ('processing','untracked'), ('sent','delivered'), ('sent','complained');
  `);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20261002020000_admin_dashboard_analytics.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const read = async () =>
    (
      await db.query<{ analytics: unknown }>(
        "select public.get_admin_dashboard_analytics() as analytics",
      )
    ).rows[0].analytics;

  await db.exec("set role service_role");
  const raw = await read();
  const analytics = parseAdminAnalytics(raw);
  assert.ok(analytics);
  assert.equal(analytics.accounts, 1202);
  assert.equal(
    analytics.signedInAccounts,
    1,
    "Created accounts are not necessarily signed-in accounts",
  );
  assert.equal(analytics.profiles, 1);
  assert.equal(analytics.registeredAccounts, 5);
  assert.equal(
    analytics.paidPurchasers,
    2,
    "Multiple purchases by one user count once; free/demo/orphan rows do not create purchasers",
  );
  assert.equal(analytics.paidRegistrations, 4);
  assert.equal(analytics.complimentaryRegistrations, 1);
  assert.equal(analytics.undatedPaidRegistrations, 1);
  assert.deepEqual(analytics.delivery, {
    pending: 1,
    processing: 1,
    failed: 180,
    sent: 2,
    delivered: 1,
    bounced: 180,
    complained: 1,
  });
  assert.equal(analytics.daily.length, 30);
  assert.equal(
    analytics.daily.reduce((sum, day) => sum + day.accounts, 0),
    2,
  );
  assert.equal(
    analytics.daily.reduce((sum, day) => sum + day.registrations, 0),
    8,
  );
  assert.equal(
    analytics.daily.reduce((sum, day) => sum + day.paidRegistrations, 0),
    3,
  );
  assert.equal(
    analytics.daily.reduce((sum, day) => sum + day.revenue, 0),
    1750,
  );
  assert.equal(analytics.daily.at(-3)?.accounts, 1, "18:29 UTC belongs to the previous IST day");
  assert.equal(analytics.daily.at(-2)?.accounts, 1, "18:31 UTC belongs to the next IST day");
  assert.equal(analytics.daily.at(-3)?.revenue, 1000);
  assert.equal(analytics.daily.at(-2)?.revenue, 750);
  await assert.rejects(() => db.query("select * from auth.users"), /permission denied/);
  await db.exec("reset role");
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await assert.rejects(read, /permission denied/);
    await db.exec("reset role");
  }
  const counts = await db.query<{ accounts: number; registrations: number }>(
    "select (select count(*)::int from auth.users) as accounts, (select count(*)::int from public.registrations) as registrations",
  );
  assert.deepEqual(counts.rows[0], { accounts: 1202, registrations: 1208 });

  assert.equal(parseAdminAnalytics(null), null);
  assert.equal(parseAdminAnalytics({ ...analytics, accounts: -1 }), null);
  assert.equal(parseAdminAnalytics({ ...analytics, accounts: Number.MAX_SAFE_INTEGER + 1 }), null);
  assert.equal(parseAdminAnalytics({ ...analytics, signedInAccounts: 1203 }), null);
  assert.equal(parseAdminAnalytics({ ...analytics, daily: analytics.daily.slice(1) }), null);
  assert.equal(parseAdminAnalytics({ ...analytics, daily: analytics.daily.toReversed() }), null);
  assert.equal(
    parseAdminAnalytics({
      ...analytics,
      daily: analytics.daily.map((day, i) => (i ? day : { ...day, date: "2026-02-30" })),
    }),
    null,
  );
  assert.doesNotMatch(JSON.stringify(raw), /@|last_sign_in_at|user_id|payment_method/);
});

test("missing analytics is explicit while complete legacy totals remain available", async () => {
  const source = await readFile(
    new URL("../src/lib/admin-records.server.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /rpc\("get_admin_dashboard_analytics", \{\}\)/);
  assert.match(source, /analyticsResult\.error \? null : parseAdminAnalytics/);
  assert.match(source, /analyticsUnavailableReason: analytics\s*\? null/);
  assert.match(source, /existing registration totals remain available/);
  const admin = await readFile(new URL("../src/lib/admin.functions.ts", import.meta.url), "utf8");
  const health = admin.slice(
    admin.indexOf("function buildSystemHealth"),
    admin.indexOf("async function loadAdminCoupon"),
  );
  assert.match(health, /overview\.analytics\?\.delivery/);
  assert.match(health, /pending: overview\.deliveryPending/);
  assert.match(health, /processing: null/);
  assert.match(health, /pendingIncludesProcessing: true/);
  assert.doesNotMatch(health, /notifications\.filter/);
});
