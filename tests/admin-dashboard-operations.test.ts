import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function source(path: string) {
  return readFile(new URL(path, root), "utf8");
}

test("coupon health uses one bounded service-role aggregate instead of raw redemption scans", async () => {
  const [migration, admin] = await Promise.all([
    source("supabase/migrations/20260809002000_admin_dashboard_performance.sql"),
    source("src/lib/admin.functions.ts"),
  ]);

  assert.match(migration, /create or replace function public\.get_admin_coupon_metrics\(\)/);
  assert.match(migration, /group by redemption\.coupon_id/);
  assert.match(migration, /max\(per_user\.user_count\)/);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/);
  assert.match(
    migration,
    /revoke all on function public\.get_admin_coupon_metrics\(\) from public, anon, authenticated/,
  );
  assert.match(
    migration,
    /grant execute on function public\.get_admin_coupon_metrics\(\) to service_role/,
  );
  assert.match(admin, /supabaseAdmin\.rpc\("get_admin_coupon_metrics"\)/);
  assert.doesNotMatch(admin, /coupon_redemptions"\)\.select\("coupon_id, status, user_id"\)/);
  assert.doesNotMatch(admin, /\.limit\(100_000\)/);
});

test("coupon cards explain working state, capacity and a non-consuming canonical dry run", async () => {
  const [admin, route] = await Promise.all([
    source("src/lib/admin.functions.ts"),
    source("src/routes/cerebrexia-ops.tsx"),
  ]);
  const dryRunStart = admin.indexOf("export const dryRunAdminCoupon");
  const dryRunEnd = admin.indexOf("function couponDatabaseValues", dryRunStart);
  const dryRun = admin.slice(dryRunStart, dryRunEnd);

  assert.ok(dryRunStart >= 0 && dryRunEnd > dryRunStart);
  assert.match(dryRun, /isTrustedAdminRequest\(\)/);
  assert.match(dryRun, /hasAdminSession\(\)/);
  assert.match(dryRun, /calculate_coupon_discount/);
  assert.doesNotMatch(dryRun, /reserve_registration_coupon|coupon_redemptions/);
  assert.match(route, /Working now/);
  assert.match(route, /Not working/);
  assert.match(route, /coupon\.healthReason/);
  assert.match(route, /coupon\.remainingCapacity/);
  assert.match(route, /Safe configuration check/);
  assert.match(route, /Due\{" "\}[\s\S]*formatMoney\(dryRunResult\.amountDue\)/);
});

test("organiser navigation covers the complete workflow and diagnostics never reveal secrets", async () => {
  const [route, admin] = await Promise.all([
    source("src/routes/cerebrexia-ops.tsx"),
    source("src/lib/admin.functions.ts"),
  ]);

  for (const label of [
    "Overview",
    "Registrations",
    "Sponsors",
    "Coupons",
    "Website messages",
    "Email deliveries",
    "Audit log",
    "System health",
  ]) {
    assert.match(route, new RegExp(`label: "${label}"`));
  }
  assert.match(route, /Secret values, payment[\s\S]*never shown or tested from this screen/);
  assert.match(admin, /no secret value is exposed here/);
  assert.doesNotMatch(route, /RAZORPAY_KEY_SECRET|RESEND_API_KEY|TURNSTILE_SECRET_KEY/);
});

test("the visual preview is development-only and cannot mutate production data", async () => {
  const route = await source("src/routes/cerebrexia-ops.tsx");

  assert.match(route, /import\.meta\.env\.DEV && deps\.preview === "dashboard"/);
  assert.match(route, /import\.meta\.env\.DEV && search\.preview === "dashboard"/);
  assert.match(route, /All records shown here are synthetic/);
  assert.match(route, /Coupon writes are intentionally disabled/);
  assert.match(route, /Live checks use the canonical database pricing function/);
});

test("admin search and CSV traverse all records using bounded private pages", async () => {
  const [admin, route] = await Promise.all([
    source("src/lib/admin.functions.ts"),
    source("src/routes/cerebrexia-ops.tsx"),
  ]);

  assert.match(admin, /\.limit\(25\)/);
  assert.match(admin, /count: "exact"/);
  assert.match(admin, /truncated:/);
  assert.match(route, /getAdminRegistrationPage/);
  assert.match(route, /cursorCreated: last\.created_at/);
  assert.match(route, /Export all matching/);
  assert.match(admin, /requirePrivateAdminRead/);
  assert.doesNotMatch(route, /Search and CSV export currently apply to those loaded records only/);
  assert.match(route, /Bounded reads protect dashboard speed/);
});
