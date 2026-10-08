import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { readAdminAccountPage, type AdminAccountDetails } from "../src/lib/admin-accounts.ts";

const id = "00000000-0000-4000-8000-000000000001";
const missingProfile: AdminAccountDetails = {
  id,
  profileComplete: false,
  fullName: null,
  college: null,
  city: null,
  yearOfStudy: null,
  phone: null,
  registrationCount: 0,
  confirmedCount: 0,
  pendingCount: 0,
};

test("admin accounts include sign-in-only users without leaking Auth metadata", async () => {
  const calls: unknown[] = [];
  const result = await readAdminAccountPage(
    { page: 2, pageSize: 25 },
    {
      listUsers: async (page, perPage) => {
        calls.push([page, perPage]);
        return {
          total: 8000,
          users: [
            {
              id,
              email: "synthetic@example.invalid",
              email_confirmed_at: "2026-09-06T10:00:00Z",
              created_at: "2026-09-06T10:00:00Z",
              last_sign_in_at: "2026-09-06T10:00:00Z",
              user_metadata: { full_name: "Synthetic account", secret: "must-not-escape" },
              identities: [{ sensitive: "must-not-escape" }],
            },
          ],
        };
      },
      details: async (ids) => {
        calls.push(ids);
        return [{ ...missingProfile, private_note: "must-not-escape" }];
      },
    },
  );
  assert.deepEqual(calls, [[2, 25], [id]]);
  assert.equal(result.total, 8000);
  assert.equal(result.records[0].profileComplete, false);
  assert.equal(result.records[0].fullName, "Synthetic account");
  assert.equal(result.records[0].registrationCount, 0);
  assert.equal(result.records[0].emailVerified, true);
  assert.doesNotMatch(
    JSON.stringify(result),
    /must-not-escape|identities|user_metadata|private_note/,
  );
});

test("account read fails visibly for missing details, provider errors and invalid pagination", async () => {
  const user = { id, created_at: "2026-09-06T10:00:00Z" };
  await assert.rejects(
    readAdminAccountPage(
      { page: 1, pageSize: 25 },
      {
        listUsers: async () => ({ users: [user], total: 1 }),
        details: async () => [],
      },
    ),
    /details could not be loaded/,
  );
  await assert.rejects(
    readAdminAccountPage(
      { page: 1, pageSize: 25 },
      {
        listUsers: async () => {
          throw new Error("Provider unavailable");
        },
        details: async () => [],
      },
    ),
    /Provider unavailable/,
  );
  await assert.rejects(
    readAdminAccountPage(
      { page: 1, pageSize: 1001 },
      {
        listUsers: async () => {
          throw new Error("Must not run");
        },
        details: async () => [],
      },
    ),
    /Invalid account page/,
  );
  assert.deepEqual(
    await readAdminAccountPage(
      { page: 1, pageSize: 25 },
      {
        listUsers: async () => ({ users: [], total: 0 }),
        details: async () => {
          throw new Error("Must not run");
        },
      },
    ),
    { records: [], total: 0, page: 1, pageSize: 25 },
  );
});

test("account enrichment is read-only, bounded, accurate and private", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table profiles (id uuid primary key, full_name text, college text, year_of_study text, city text);
    create table registrations (id uuid, user_id uuid, payment_status text, phone text, created_at timestamptz);
    grant usage on schema public to service_role;
    grant select on profiles, registrations to service_role;
    insert into profiles values ('${id}', 'Saved name', 'Synthetic College','First Year','Patna');
    insert into registrations values
      (md5('paid')::uuid, '${id}', 'paid','9876543210','2026-09-02'),
      (md5('pending')::uuid, '${id}', 'pending','9876543211','2026-09-03'),
      (md5('demo')::uuid, '${id}', 'test_paid','9876543212','2026-09-01');
  `);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/20260906171116_admin_account_visibility.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const missing = "00000000-0000-4000-8000-000000000002";
  const read = async (ids: string[] | null) =>
    (
      await db.query<{ data: AdminAccountDetails[] }>(
        "select public.get_admin_account_details($1::uuid[]) as data",
        [ids],
      )
    ).rows[0].data;
  await db.exec("set role service_role");
  const rows = await read([id, missing, id]);
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.find((row) => row.id === missing),
    { ...missingProfile, id: missing },
  );
  const saved = rows.find((row) => row.id === id)!;
  assert.equal(saved.registrationCount, 3);
  assert.equal(saved.confirmedCount, 1, "Test passes must not count as confirmed payments");
  assert.equal(saved.pendingCount, 1);
  assert.equal(saved.phone, "9876543211");
  assert.equal(saved.fullName, "Saved name");
  assert.deepEqual(await read([]), []);
  await assert.rejects(read(Array(101).fill(id)), /invalid_account_page/);
  await assert.rejects(read(null), /invalid_account_page/);
  await db.exec("reset role");
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`set role ${role}`);
    await assert.rejects(read([id]), /permission denied/);
    await db.exec("reset role");
  }
  assert.equal(
    (await db.query<{ count: number }>("select count(*)::int as count from registrations")).rows[0]
      .count,
    3,
  );
});

test("account API requires private admin session and email sync remains owner-scoped", async () => {
  const admin = await readFile(new URL("../src/lib/admin.functions.ts", import.meta.url), "utf8");
  const handler = admin.slice(
    admin.indexOf("export const getAdminAccountPage"),
    admin.indexOf("export const getAdminRegistrationPage"),
  );
  assert.ok(
    handler.indexOf("await requirePrivateAdminRead()") <
      handler.indexOf("return loadAdminAccountPage(data)"),
  );
  assert.match(
    admin,
    /async function requirePrivateAdminRead\(\) \{\s*protectPrivateResponse\(\);\s*if \(!\(await hasAdminSession\(\)\)\)/,
  );
  const profile = await readFile(
    new URL("../src/lib/profile.functions.ts", import.meta.url),
    "utf8",
  );
  const sync = profile.slice(
    profile.indexOf("if (profileRow && profileRow.email"),
    profile.indexOf("const notificationRowsByRegistration"),
  );
  assert.match(sync, /await supabaseAdmin/);
  assert.match(sync, /\.eq\("id", context.userId\)/);
});
