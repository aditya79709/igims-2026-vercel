// Runs the real browser -> TanStack handlers -> Supabase SDK -> SQL flow against
// an isolated local RPC adapter. No production credentials or registrations used.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright";
import { makeStaffPassword, hashStaffPassword } from "../src/lib/staff-password.server.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const artifacts = await mkdtemp(join(tmpdir(), "cerebrexia-staff-browser-"));
const secret = "sb_secret_" + randomBytes(32).toString("hex");
const publishable = "sb_publishable_synthetic_local_only";
const db = new PGlite();
const value = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.v;
let vite,
  browser,
  serverLog = "",
  gateway;
const agent = "/Users/aditya/.npm/_npx/dbf58e00439270c6/node_modules/.bin/agent-browser";
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
    grant usage on schema public,auth to anon,authenticated,service_role;`);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort())
    await db.exec(
      (await readFile(new URL(f, folder), "utf8")).replace(
        "create extension if not exists pgcrypto;",
        "",
      ),
    );
  const password = makeStaffPassword();
  const staffId = await value("select admin_manage_staff('synthetic-admin','create',null,$1) v", [
    JSON.stringify({
      username: "browser-volunteer",
      displayName: "Synthetic Gate Coordinator",
      hash: await hashStaffPassword(password),
    }),
  ]);
  await db.query("select admin_manage_staff('synthetic-admin','assign',$1,$2)", [
    staffId,
    JSON.stringify({
      eventKey: "day:2026-12-18",
      eventName: "Festival day / 18 December",
      gate: "Gate A",
    }),
  ]);
  for (const [eventKey, eventName] of [
    ["day:2026-12-19", "Festival day / 19 December"],
    ["event:synthetic-stage", "Synthetic Stage Event"],
  ]) {
    await db.query("select admin_manage_staff('synthetic-admin','assign',$1,$2)", [
      staffId,
      JSON.stringify({ eventKey, eventName, gate: "Gate A" }),
    ]);
  }
  const register = async () =>
    (
      await db.query(`insert into registrations(full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition,selected_events,registration_type)
    values('Synthetic Participant','synthetic@example.invalid','9876543210','Synthetic College','paid',true,'2026','[{"id":"synthetic-stage","name":"Synthetic Stage Event"}]'::jsonb,'Delegate + Events Pass') returning id,pass_token`)
    ).rows[0];
  const rpc = {
    consume_staff_attempt: ["p_key", "p_max", "p_seconds"],
    staff_login_record: ["p_username"],
    start_staff_session: ["p_staff", "p_expected_hash", "p_token_hash"],
    staff_password_context: ["p_hash"],
    end_staff_session: ["p_hash"],
    redeem_staff_admission: ["p_session_hash", "p_event", "p_gate", "p_token", "p_hash"],
    admin_staff_page: ["p_page", "p_query"],
    admin_scan_page: ["p_page", "p_event"],
  };
  gateway = createServer(async (req, res) => {
    const fn = req.url?.split("/").pop();
    if (
      req.method !== "POST" ||
      !req.url?.startsWith("/rest/v1/rpc/") ||
      !rpc[fn] ||
      req.headers.apikey !== secret
    ) {
      res.writeHead(403, { "content-type": "application/json" });
      res.end('{"message":"Synthetic gateway denied"}');
      return;
    }
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 64000) throw new Error("too big");
      }
      const args = JSON.parse(body);
      const data = await value(
        `select ${fn}(${rpc[fn].map((_, i) => "$" + (i + 1)).join(",")}) v`,
        rpc[fn].map((k) => args[k]),
      );
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(data ?? null));
    } catch (error) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ message: "Synthetic SQL request failed", code: error.code }));
    }
  });
  await new Promise((resolve) => gateway.listen(0, "127.0.0.1", resolve));
  const api = `http://127.0.0.1:${gateway.address().port}`;
  const base = "http://127.0.0.1:8084";
  vite = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "dev",
      "--host",
      "127.0.0.1",
      "--port",
      "8084",
      "--strictPort",
    ],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "development",
        STAFF_CHECKIN_ENABLED: "true",
        STAFF_GROUP_PASSES_ENABLED: "true",
        STORAGE_SUPABASE_URL: api,
        SUPABASE_URL: api,
        VITE_SUPABASE_URL: api,
        STORAGE_SUPABASE_SECRET_KEY: secret,
        STORAGE_SUPABASE_SERVICE_ROLE_KEY: secret,
        SUPABASE_SERVICE_ROLE_KEY: secret,
        STORAGE_SUPABASE_PUBLISHABLE_KEY: publishable,
        STORAGE_SUPABASE_ANON_KEY: publishable,
        SUPABASE_PUBLISHABLE_KEY: publishable,
        VITE_SUPABASE_PUBLISHABLE_KEY: publishable,
        ADMIN_SESSION_SECRET: randomBytes(32).toString("hex"),
        ADMIN_DASHBOARD_PASSWORD: makeStaffPassword(),
        COUPON_HASH_SECRET: randomBytes(32).toString("hex"),
        REGISTRATION_RATE_LIMIT_SECRET: randomBytes(32).toString("hex"),
        RESEND_API_KEY: "",
        RAZORPAY_KEY_SECRET: "",
        RAZORPAY_KEY_ID: "",
        RAZORPAY_WEBHOOK_SECRET: "",
      },
    },
  );
  vite.stdout.on("data", (data) => {
    serverLog += data;
  });
  vite.stderr.on("data", (data) => {
    serverLog += data;
  });
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      ready = (await fetch(base + "/team/scanner")).ok;
    } catch {}
    if (ready) break;
    if (vite.exitCode !== null)
      throw new Error("Isolated dev server exited: " + serverLog.slice(-2000));
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.equal(ready, true, "isolated dev server ready");
  const legacy = await fetch(base + "/staff/scanner?source=bookmark", { redirect: "manual" });
  assert.equal(legacy.status, 308);
  assert.equal(legacy.headers.get("location"), "/team/scanner?source=bookmark");
  // Skill-required dev-server visual gut check before proceeding to flow tests.
  const agentEnv = {
    ...process.env,
    AGENT_BROWSER_EXECUTABLE_PATH: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  };
  const runAgent = (args) =>
    execFileSync(agent, ["--session", "staff-isolated", ...args], {
      cwd: root,
      env: agentEnv,
      timeout: 30000,
    }).toString();
  console.log(runAgent(["open", base + "/team/scanner"]));
  runAgent(["wait", "--load", "networkidle"]);
  console.log(runAgent(["snapshot", "-i"]));
  runAgent(["screenshot", join(artifacts, "scanner-agent.png")]);
  runAgent(["close"]);
  browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  const checks = [];
  for (const width of [360, 390, 820, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/team/scanner");
    await page.getByRole("heading", { name: "Check-in Team Login", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Start scanner", exact: true }).count(), 0);
    await page.getByLabel("Username", { exact: true }).fill("browser-volunteer");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in to scanner", exact: true }).click();
    await page.getByRole("button", { name: "Use this checkpoint", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Start scanner", exact: true }).count(), 0);
    await page
      .getByLabel("Event and gate", { exact: true })
      .selectOption({ label: "Day 1 · 18 December / Gate A" });
    await page.getByRole("button", { name: "Use this checkpoint", exact: true }).click();
    await page.getByRole("button", { name: "Start scanner", exact: true }).waitFor();
    const cookie = (await context.cookies()).find((c) => c.name === "cerebrexia-staff");
    assert.ok(cookie?.httpOnly && cookie.sameSite === "Strict");
    assert.equal(await page.evaluate(() => document.cookie.includes("cerebrexia-staff")), false);
    const r = await register();
    for (const expected of ["accepted", "already_used"]) {
      await page
        .getByLabel("Or paste the secure QR link/code", { exact: true })
        .fill("https://www.cognitoresources.in.net/pass/" + r.pass_token);
      await page.getByRole("button", { name: "Verify & admit", exact: true }).click();
      await page.locator(`[data-result="${expected}"]`).waitFor();
      assert.match(await page.locator(".scanner-result h2").innerText(), /18 December/);
      assert.equal(
        await page.getByRole("button", { name: "Change checkpoint", exact: true }).isDisabled(),
        true,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
        `scanner overflow ${width}`,
      );
      if (expected === "accepted")
        await page.screenshot({ path: join(artifacts, `accepted-${width}.png`) });
      await page.getByRole("button", { name: "Scan next", exact: true }).click();
    }
    assert.equal(
      await value(
        "select count(*)::int v from ticket_scan_logs where result='accepted' and entitlement_id in(select id from admission_entitlements where registration_id=$1)",
        [r.id],
      ),
      1,
    );
    for (const checkpoint of ["Day 2 · 19 December / Gate A", "Synthetic Stage Event / Gate A"]) {
      await page.getByRole("button", { name: "Change checkpoint", exact: true }).click();
      await page.getByLabel("Event and gate", { exact: true }).selectOption({ label: checkpoint });
      await page.getByRole("button", { name: "Use this checkpoint", exact: true }).click();
      await page.getByLabel("Or paste the secure QR link/code", { exact: true }).fill(r.pass_token);
      await page.getByRole("button", { name: "Verify & admit", exact: true }).click();
      await page.locator('[data-result="accepted"]').waitFor();
      await page.getByRole("button", { name: "Scan next", exact: true }).click();
    }
    assert.equal(
      await value(
        "select count(*)::int v from admission_entitlements where registration_id=$1 and status='used'",
        [r.id],
      ),
      3,
    );
    assert.equal(
      await value(
        "select status v from admission_entitlements where registration_id=$1 and event_key='day:2026-12-20'",
        [r.id],
      ),
      "issued",
    );
    await db.query("update registrations set payment_status='refunded' where id=$1", [r.id]);
    await page.getByLabel("Or paste the secure QR link/code", { exact: true }).fill(r.pass_token);
    await page.getByRole("button", { name: "Verify & admit", exact: true }).click();
    await page.locator('[data-result="revoked"]').waitFor();
    assert.equal(await page.locator('[data-result="revoked"] dl').count(), 0);
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByRole("heading", { name: "Check-in Team Login", exact: true }).waitFor();
    assert.equal(
      (await context.cookies()).some((c) => c.name === "cerebrexia-staff"),
      false,
    );
    assert.deepEqual(errors, []);
    checks.push({
      width,
      login: true,
      privateCookie: true,
      acceptedOnce: true,
      duplicate: true,
      checkpointLocked: true,
      singleQrIndependentDaysAndEvent: true,
      refunded: true,
      logout: true,
      overflow: false,
      runtimeErrors: errors,
    });
    await context.close();
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  page.on("pageerror", (error) => console.log("Admin preview runtime error: " + error.message));
  await page.goto(base + "/cerebrexia-ops?preview=dashboard");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Team & Entry", exact: true }).click();
  await page.getByRole("button", { name: "Create team login", exact: true }).click();
  try {
    await page.getByRole("heading", { name: "Create Team Login", exact: true }).waitFor();
  } catch (error) {
    await page.screenshot({ path: join(artifacts, "admin-failure.png"), fullPage: true });
    console.log((await page.locator("body").innerText()).slice(-4000));
    throw error;
  }
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
    false,
    "admin mobile overflow",
  );
  await page.screenshot({ path: join(artifacts, "admin-staff-mobile.png"), fullPage: true });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  for (const width of [360, 390, 820, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.locator("section.staff-manager").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Manage Demo · Main gate team", exact: true }).click();
    await page.getByLabel("How much access?", { exact: true }).selectOption("scope:all");
    await page.getByLabel("Gate or entrance name", { exact: true }).fill("Main Gate");
    await page.getByRole("button", { name: "Review checkpoint access", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Confirm access", exact: true }).isDisabled(),
      true,
    );
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
      `admin overflow ${width}`,
    );
    await page
      .locator("section.staff-manager")
      .screenshot({ path: join(artifacts, `team-management-${width}.png`) });
    await page.getByRole("button", { name: "Manage Demo · Main gate team", exact: true }).click();
  }
  await page.getByRole("button", { name: "Entry history", exact: true }).click();
  await page.getByRole("heading", { name: "Entry history", exact: true }).waitFor();
  assert.equal(await page.locator(".staff-account").count(), 0);
  await page.getByRole("button", { name: "Group review", exact: true }).click();
  await page.getByRole("heading", { name: "Group participant review", exact: true }).waitFor();
  assert.equal(await page.locator(".staff-pagination").count(), 0);
  await writeFile(join(artifacts, "checks.json"), JSON.stringify(checks, null, 2));
  console.log(
    `PASS: team login, cookie, fixed checkpoint, same QR across separate days/event, duplicate/refund rejection and logout at 360/390/820/1440px. Admin responsive management, creation modal, confirmation and preview write protection checked. Evidence: ${artifacts}`,
  );
} finally {
  await browser?.close();
  vite?.kill("SIGTERM");
  if (vite && vite.exitCode === null)
    await Promise.race([
      new Promise((r) => vite.once("exit", r)),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  if (vite && vite.exitCode === null) vite.kill("SIGKILL");
  await new Promise((resolve) => (gateway ? gateway.close(resolve) : resolve()));
  await db.close();
  await writeFile(join(artifacts, "server.log"), serverLog);
  console.log("Isolated browser test stopped; production unchanged. " + artifacts);
}
