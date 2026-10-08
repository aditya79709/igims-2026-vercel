import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function source(path: string) {
  return readFile(new URL(path, root), "utf8");
}

test("sponsor enquiries are server-validated, rate-limited and private", async () => {
  const [migration, timestampFix, serverFunction, turnstile] = await Promise.all([
    source("supabase/migrations/20260803100000_sponsor_enquiries.sql"),
    source("supabase/migrations/20260803101000_fix_sponsor_rate_limit_timestamp.sql"),
    source("src/lib/sponsor.functions.ts"),
    source("src/lib/turnstile.server.ts"),
  ]);

  assert.match(migration, /create table if not exists public\.sponsor_inquiries/);
  assert.match(migration, /force row level security/);
  assert.match(
    migration,
    /revoke all privileges on table public\.%I from public, anon, authenticated/,
  );
  assert.match(migration, /if attempt_count > 3/);
  assert.match(migration, /interval '30 minutes'/);
  assert.match(migration, /submission_intent_id uuid not null unique/);
  assert.match(migration, /where submission_intent_id = p_submission_intent_id/);
  assert.match(migration, /grant execute[\s\S]*to service_role/);
  assert.match(timestampFix, /v_now timestamptz := clock_timestamp\(\)/);
  assert.match(timestampFix, /attempts\.window_started_at <= v_now/);
  assert.match(serverFunction, /isTrustedWebsiteRequest/);
  assert.match(serverFunction, /createHmac\("sha256"/);
  assert.match(serverFunction, /verifySponsorTurnstile/);
  assert.match(turnstile, /sponsorship: "sponsor_inquiry"/);
});

test("sponsor enquiries have a dedicated audited admin workflow", async () => {
  const [adminFunctions, adminRoute, manager] = await Promise.all([
    source("src/lib/admin.functions.ts"),
    source("src/routes/cerebrexia-ops.tsx"),
    source("src/components/admin/SponsorManager.tsx"),
  ]);

  assert.match(adminRoute, /id: "sponsors", label: "Sponsors"/);
  assert.match(adminRoute, /<SponsorManager/);
  assert.match(adminFunctions, /updateSponsorInquiry/);
  assert.match(adminFunctions, /deleteSponsorInquiry/);
  assert.match(adminFunctions, /logAudit\("sponsor\.updated", "sponsor"/);
  assert.match(adminFunctions, /logAudit\("sponsor\.deleted", "sponsor"/);
  assert.match(manager, /Yes, delete/);
  assert.match(manager, /Export this page/);
  assert.match(manager, /getAdminSponsorPage/);
  assert.match(manager, /Private organiser notes/);
});

test("partnerships have a dedicated menu page with official contacts and a protected form", async () => {
  const [sponsors, route, home, navbar, data] = await Promise.all([
    source("src/components/site/Sponsors.tsx"),
    source("src/routes/partner-with-us.tsx"),
    source("src/routes/index.tsx"),
    source("src/components/site/Navbar.tsx"),
    source("src/data/festData.ts"),
  ]);

  assert.match(route, /createFileRoute\("\/partner-with-us"\)/);
  assert.match(route, /<Sponsors \/>/);
  assert.doesNotMatch(home, /<Sponsors \/>/);
  assert.match(navbar, /link\.to === "\/partner-with-us"/);
  assert.match(data, /Partner With Us/);
  assert.match(sponsors, /Start a conversation/);
  assert.match(sponsors, /Partner with CEREBREXIA/);
  assert.match(sponsors, /SponsorTurnstile/);
  assert.match(sponsors, /submitSponsorInquiry/);
  assert.match(sponsors, /Admin-only/);
  assert.match(data, /email: "cognitoresources@gmail\.com"/);
  assert.match(data, /Raj Bhardwaj/);
  assert.match(data, /\+91 62007 05425/);
});

test("accommodation clearly separates planning references from confirmed inventory", async () => {
  const [route, data, imageDelivery] = await Promise.all([
    source("src/routes/accommodation.tsx"),
    source("src/data/festData.ts"),
    source("scripts/optimise-festival-imagery.py"),
  ]);

  assert.match(route, /Planning reference:/);
  assert.match(route, /Booking opens after inventory confirmation/);
  assert.match(route, /programmeImage\("room"\)/);
  assert.match(imageDelivery, /"room": "accommodation-campus-room\.jpg"/);
  assert.match(data, /Final CEREBREXIA 2026 buildings, capacity, pricing and allocations/);
  assert.match(data, /Women’s Accommodation Desk/);
  assert.match(data, /Men’s Accommodation Desk/);
  assert.match(data, /without any refund/);
  assert.doesNotMatch(data, /Avinash Kumar|Shruti Choudhary/);
});
