import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { csvCell } from "../src/lib/admin-records.ts";

// Isolated PostgreSQL, synthetic records only. Never connects to Supabase.
test("complete admin reporting handles 8,000 registrations and denies public access", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create table public.profiles (id uuid primary key, year_of_study text not null, city text not null);
      create table public.registrations (
        id uuid primary key, user_id uuid, created_at timestamptz not null, delegate_id text,
        full_name text, email text, phone text, college text, fest_edition text,
        selected_events jsonb, payment_status text, payment_method text, amount_due integer
      );
      create table public.sponsor_inquiries (id uuid primary key, created_at timestamptz, status text, organisation text);
      create table public.registration_notification_outbox (
        id uuid primary key, registration_id uuid, created_at timestamptz, kind text, source text,
        status text, attempt_count integer, max_attempts integer, next_attempt_at timestamptz,
        last_error text, sent_at timestamptz, delivery_payload jsonb
      );
      create table public.admin_audit_log (id uuid primary key, created_at timestamptz, target_type text, action text);
      insert into public.profiles values (md5('profile')::uuid, 'Third year', 'Patna');
      insert into public.registrations
        select md5(n::text)::uuid, md5('profile')::uuid,
          '2026-09-01'::timestamptz + (n / 4) * interval '1 second',
          'TEST-' || lpad(n::text, 5, '0'), 'Synthetic delegate ' || n,
          'test-' || n || '@example.invalid', '+910000000000', 'Synthetic college', '2026',
          '[]'::jsonb, (array['paid','pending','failed','test_paid'])[n % 4 + 1],
          case when n % 4 = 3 then 'not_required' else 'razorpay' end, 1199
        from generate_series(1, 8000) n;
      insert into public.sponsor_inquiries
        select md5('sponsor' || n)::uuid, '2026-09-01'::timestamptz, 'new', 'Synthetic partner ' || n
        from generate_series(1, 1001) n;
      insert into public.registration_notification_outbox
        select md5('notification' || n)::uuid, md5(n::text)::uuid, '2026-09-01'::timestamptz,
          'delegate_confirmation', 'verified_payment', 'failed', 1, 8, now(), 'Temporary failure', null,
          '{"private_email_body":"must not leave private RPC"}'::jsonb
        from generate_series(1, 180) n;
      insert into public.admin_audit_log
        select md5('audit' || n)::uuid, '2026-09-01'::timestamptz, 'coupon', 'coupon.updated'
        from generate_series(1, 90) n;
      grant usage on schema public to service_role;
      grant select on public.profiles, public.registrations, public.sponsor_inquiries,
        public.registration_notification_outbox, public.admin_audit_log to service_role;
    `);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20260905010000_admin_complete_records.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    // Apply both pending release migrations together, as staging will.
    await db.exec(
      "alter table public.registration_notification_outbox add column provider_message_id text",
    );
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20260906033347_email_delivery_receipts.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const records = async (
      kind: string,
      query = "",
      status = "all",
      offset = 0,
      limit = 25,
      cursor?: { created_at: string; id: string },
    ) => {
      const { rows } = await db.query<{
        result: {
          total: number;
          records: Array<{
            id: string;
            created_at: string;
            delegate_id?: string;
            profiles?: { city: string };
          }>;
        };
      }>("select public.get_admin_records($1,$2,$3,'all',$4,$5,'2026-09-02',$6,$7) as result", [
        kind,
        query,
        status,
        offset,
        limit,
        cursor?.created_at ?? null,
        cursor?.id ?? null,
      ]);
      return rows[0].result;
    };
    await t.test("global totals include records beyond the old 1,000-row limit", async () => {
      const { rows } = await db.query<{ totals: Record<string, number> }>(
        "select public.get_admin_overview() as totals",
      );
      assert.equal(rows[0].totals.registrations, 8000);
      assert.equal(rows[0].totals.paid, 2000);
      assert.equal(rows[0].totals.pending, 2000);
      assert.equal(rows[0].totals.demo, 2000);
      assert.equal(rows[0].totals.recordedRevenue, 2000 * 1199);
      assert.equal(rows[0].totals.sponsors, 1001);
      assert.equal(rows[0].totals.deliveryFailed, 180);
      assert.equal(rows[0].totals.auditEntries, 90);
    });
    await t.test("search finds old records and filters safely", async () => {
      const oldest = await records("registrations", "TEST-00001");
      assert.equal(oldest.total, 1);
      assert.equal(oldest.records[0].delegate_id, "TEST-00001");
      assert.equal(oldest.records[0].profiles?.city, "Patna");
      assert.equal((await records("registrations", "", "paid", 1975)).records.length, 25);
      assert.equal((await records("registrations", "' OR 1=1 --")).total, 0);
      assert.equal((await records("registrations", "%")).total, 0);
    });
    await t.test(
      "stable keyset export covers every record exactly once, including tied dates",
      async () => {
        const ids = new Set<string>();
        let cursor: { created_at: string; id: string } | undefined;
        for (let page = 0; page <= 40; page++) {
          const next = await records("registrations", "", "all", 0, 200, cursor);
          assert.equal(next.total, 8000);
          for (const row of next.records) {
            assert.ok(!ids.has(row.id));
            ids.add(row.id);
          }
          if (next.records.length < 200) break;
          cursor = next.records.at(-1);
        }
        assert.equal(ids.size, 8000);
      },
    );
    await t.test("sponsors, notifications and audit all support older pages", async () => {
      assert.equal((await records("sponsors", "", "all", 1000)).records.length, 1);
      const notifications = await records("notifications", "", "failed", 150);
      assert.equal(notifications.records.length, 25);
      assert.ok(!JSON.stringify(notifications).includes("private_email_body"));
      assert.equal((await records("audit", "", "coupon", 75)).records.length, 15);
      assert.equal((await records("audit", "", "registration")).total, 0);
    });
    await t.test("anonymous and signed-in delegates cannot execute admin RPCs", async () => {
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`set role ${role}`);
        try {
          await assert.rejects(() => records("registrations"), /permission denied/);
          await assert.rejects(
            () => db.query("select public.get_admin_overview()"),
            /permission denied/,
          );
        } finally {
          await db.exec("reset role");
        }
      }
      await db.exec("set role service_role");
      try {
        assert.equal((await records("registrations")).total, 8000);
      } finally {
        await db.exec("reset role");
      }
    });
    await t.test(
      "admin notification pages include verified provider state without email bodies",
      async () => {
        await db.exec(
          "update public.registration_notification_outbox set delivery_state='bounced',delivery_event_at=now() where id=md5('notification1')::uuid",
        );
        const bounced = await records("notifications", "", "delivery:bounced");
        assert.equal(bounced.total, 1);
        assert.equal(bounced.records.length, 1);
        assert.match(JSON.stringify(bounced), /delivery_state.*bounced/);
        assert.doesNotMatch(
          JSON.stringify(bounced),
          /private_email_body|delivery_payload|provider_first_attempt_at/,
        );
        assert.equal((await records("notifications", "", "delivery:untracked")).total, 179);
      },
    );
    await t.test("invalid pages and incomplete cursors fail closed", async () => {
      await assert.rejects(() => records("unknown"), /invalid_admin_page/);
      await assert.rejects(() => records("registrations", "", "all", -1), /invalid_admin_page/);
      await assert.rejects(() => records("registrations", "", "all", 0, 201), /invalid_admin_page/);
      await assert.rejects(() => records("registrations", "x".repeat(121)), /invalid_admin_page/);
      await assert.rejects(
        () => db.query("select public.get_admin_records('registrations',p_limit=>null)"),
        /invalid_admin_page/,
      );
      await assert.rejects(
        () => db.query("select public.get_admin_records('registrations',p_cursor_created=>now())"),
        /invalid_admin_page/,
      );
    });
  } finally {
    await db.close();
  }
});

test("CSV export escapes quotes and neutralises spreadsheet formulas", () => {
  assert.equal(csvCell('A "quoted" name'), '"A ""quoted"" name"');
  for (const input of ["=1+1", " +919999999999", "\t@SUM(1)", "\u0000-1+2"]) {
    assert.equal(csvCell(input).slice(0, 2), "\"'");
  }
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell("Ordinary name"), '"Ordinary name"');
});
