import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  adminPasswordStrengthError,
  constantTimePasswordMatch,
  hashAdminPassword,
  verifyAdminPasswordHash,
} from "../src/lib/admin-password.server.ts";

const root = new URL("../", import.meta.url);

async function source(path: string) {
  return readFile(new URL(path, root), "utf8");
}

test("organiser operations uses the private route while retired paths are generic 404s", async () => {
  const [route, routeTree, server, notifications] = await Promise.all([
    source("src/routes/cerebrexia-ops.tsx"),
    source("src/routeTree.gen.ts"),
    source("src/server.ts"),
    source("src/lib/registration-notifications.server.ts"),
  ]);

  assert.match(route, /createFileRoute\("\/cerebrexia-ops"\)/);
  assert.match(routeTree, /fullPath: '\/cerebrexia-ops'/);
  assert.doesNotMatch(routeTree, /fullPath: '\/admin'/);
  assert.match(server, /\(\?:admin\|magic\)/);
  assert.match(server, /new Response\("Not Found",[\s\S]*status: 404/);
  assert.match(notifications, /`\/cerebrexia-ops\?registration=/);
});

test("admin password hashes use bounded scrypt and reject incorrect credentials", async () => {
  const password = "A-strong-organiser-passphrase-2026!";
  const encoded = await hashAdminPassword(password);

  assert.match(encoded, /^scrypt\$1\$32768\$8\$1\$/);
  assert.equal(await verifyAdminPasswordHash(password, encoded), true);
  assert.equal(await verifyAdminPasswordHash(`${password}x`, encoded), false);
  assert.equal(adminPasswordStrengthError("weak") !== null, true);
  assert.equal(constantTimePasswordMatch("same", "same"), true);
  assert.equal(constantTimePasswordMatch("same", "different"), false);
});

test("password recovery stores only keyed artifacts and invalidates prior sessions", async () => {
  const [migration, recovery, session] = await Promise.all([
    source("supabase/migrations/20260803060000_admin_password_recovery.sql"),
    source("src/lib/admin-recovery.functions.ts"),
    source("src/lib/admin-session.server.ts"),
  ]);

  assert.match(migration, /admin_recovery_challenges/);
  assert.match(migration, /otp_hash text not null/);
  assert.match(migration, /max_attempts integer not null default 5/);
  assert.match(migration, /v_now \+ interval '10 minutes'/);
  assert.match(migration, /session_version = session_version \+ 1/);
  assert.match(migration, /force row level security/);
  assert.match(migration, /revoke all privileges[\s\S]*from public, anon, authenticated/);
  assert.match(recovery, /createHmac\("sha256"/);
  assert.match(recovery, /randomInt\(0, 100_000_000\)/);
  assert.match(recovery, /If organiser recovery is available/);
  assert.doesNotMatch(recovery, /kradi7970|gmail\.com/i);
  assert.match(session, /credentialVersion !== state\.sessionVersion/);
  assert.match(session, /__Host-cerebrexia-ops-v4/);
  assert.match(session, /httpOnly: true/);
  assert.match(session, /sameSite: "strict"/);
});

test("operational throttles are atomic and server-only", async () => {
  const [migration, admin, payment] = await Promise.all([
    source("supabase/migrations/20260809000000_operational_rate_limit_hardening.sql"),
    source("src/lib/admin.functions.ts"),
    source("src/lib/payment.functions.ts"),
  ]);

  assert.match(migration, /create or replace function public\.consume_admin_login_attempt/);
  assert.match(migration, /create or replace function public\.consume_registration_submit_attempt/);
  assert.match(migration, /for update/);
  assert.match(migration, /registration_submit_attempts force row level security/);
  assert.match(migration, /revoke all privileges[\s\S]*from public, anon, authenticated/);
  assert.match(migration, /grant execute[\s\S]*to service_role/);
  assert.match(admin, /\.rpc\(\s*"consume_admin_login_attempt"/);
  assert.doesNotMatch(admin, /admin_login_attempts"\)\.upsert/);
  assert.match(payment, /\.rpc\(\s*"consume_registration_submit_attempt"/);
});

test("webhook ingress is bounded and provider errors do not log response bodies", async () => {
  const [webhook, razorpay] = await Promise.all([
    source("src/routes/api.razorpay-webhook.ts"),
    source("src/lib/razorpay.server.ts"),
  ]);

  assert.match(webhook, /MAX_WEBHOOK_BYTES = 1024 \* 1024/);
  assert.match(webhook, /Unsupported content type/);
  assert.match(webhook, /Payload too large/);
  assert.match(webhook, /request\.body\.getReader\(\)/);
  assert.doesNotMatch(webhook, /request\.text\(\)/);
  assert.doesNotMatch(razorpay, /body\.slice/);
  assert.match(razorpay, /Request failed \(\$\{response\.status\}\)/);
});

test("security headers and catastrophic retry work without inline event handlers", async () => {
  const [server, errorPage] = await Promise.all([
    source("src/server.ts"),
    source("src/lib/error-page.ts"),
  ]);

  assert.match(server, /Strict-Transport-Security/);
  assert.match(server, /Cross-Origin-Resource-Policy/);
  assert.match(server, /X-Request-ID/);
  assert.match(server, /X-Permitted-Cross-Domain-Policies/);
  assert.match(errorPage, /<a class="primary" href="">Try again<\/a>/);
  assert.doesNotMatch(errorPage, /onclick=/);
});

test("public QR verification exposes status without personal information", async () => {
  const [passServer, passRoute] = await Promise.all([
    source("src/lib/pass.functions.ts"),
    source("src/routes/pass.$token.tsx"),
  ]);

  assert.match(passServer, /\.eq\("pass_token", data\.token\)/);
  assert.match(passServer, /registration\.payment_status !== "paid"/);
  assert.doesNotMatch(passServer, /full_name|college|selected_events/);
  assert.doesNotMatch(passRoute, /pass\.fullName|pass\.college|pass\.selectedEvents/);
  assert.match(passRoute, /Admission status/);
});

test("profile writes are server-validated and do not trust editable auth metadata in RLS", async () => {
  const [migration, profile] = await Promise.all([
    source("supabase/migrations/20260809001000_profile_write_security.sql"),
    source("src/lib/profile.functions.ts"),
  ]);
  const saveStart = profile.indexOf("export const saveCurrentProfile");
  const saveHandler = profile.slice(saveStart);

  assert.match(migration, /drop policy if exists profiles_insert_own/);
  assert.match(migration, /drop policy if exists profiles_update_own/);
  assert.match(migration, /revoke insert, update, delete[\s\S]*from authenticated/);
  assert.doesNotMatch(migration, /user_metadata/);
  assert.match(saveHandler, /requireSupabaseAuth/);
  assert.match(saveHandler, /import\("@\/integrations\/supabase\/client\.server"\)/);
  assert.match(saveHandler, /supabaseAdmin[\s\S]*\.from\("profiles"\)/);
});

test("financial records cannot be physically deleted from the admin dashboard", async () => {
  const [admin, route] = await Promise.all([
    source("src/lib/admin.functions.ts"),
    source("src/routes/cerebrexia-ops.tsx"),
  ]);
  const start = admin.indexOf("export const deleteRegistration");
  const end = admin.indexOf("export const getAdminCoupons", start);
  const deletion = admin.slice(start, end);

  assert.match(deletion, /Only pending or failed drafts can be permanently deleted/);
  assert.match(deletion, /\.in\("payment_status", \["pending", "failed"\]\)/);
  assert.match(route, /Delete unconfirmed draft/);
  assert.match(route, /retained for payment reconciliation and audit/);
});
