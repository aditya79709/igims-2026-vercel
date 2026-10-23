// Runs the real browser -> TanStack handlers -> Supabase SDK -> SQL flow against
// an isolated local RPC adapter. No production credentials or registrations used.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright";
import QRCode from "qrcode";
import { H3Event, updateSession, sealSession } from "h3-v2";
import { makeStaffPassword, hashStaffPassword } from "../src/lib/staff-password.server.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const artifacts = await mkdtemp(join(tmpdir(), "cerebrexia-qr-browser-"));
const secret = "sb_secret_" + randomBytes(32).toString("hex");
const publishable = "sb_publishable_synthetic_local_only";
const adminSecret = randomBytes(32).toString("hex");
const ownerId = randomUUID();
const ownerUser = { id: ownerId, email: 'owner@example.invalid', app_metadata: {provider:'google',providers:['google']}, user_metadata:{}, aud:'authenticated', created_at:new Date().toISOString() };
const ownerToken = [Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'), Buffer.from(JSON.stringify({...ownerUser,sub:ownerId,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'), randomBytes(32).toString('base64url')].join('.');
const db = new PGlite();
const value = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.v;
let vite,
  browser,
  serverLog = "",
  gateway;
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, created_at timestamptz default now(), last_sign_in_at timestamptz);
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
  await db.exec(
    "create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$",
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
    pass_admission_days: ["p_owner", "p_delegate"],
    admin_scan_page_filtered: ["p_page", "p_event", "p_date", "p_gate", "p_staff", "p_query"],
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
    // Synthetic identity provider only: accept exactly this test token, never arbitrary JWTs.
    res.setHeader('access-control-allow-origin', 'http://127.0.0.1:8096');
    res.setHeader('access-control-allow-headers', 'authorization,apikey,content-type,x-client-info,x-supabase-api-version');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method === 'GET' && req.url === '/auth/v1/user') {
      const allowed = req.headers.authorization === `Bearer ${ownerToken}` && req.headers.apikey === publishable;
      res.writeHead(allowed ? 200 : 401, {'content-type':'application/json'});
      res.end(JSON.stringify(allowed ? ownerUser : {message:'Synthetic auth denied'})); return;
    }
    if (req.method === 'GET' && req.url?.startsWith('/rest/v1/admin_security_state?') && req.headers.apikey === secret) {
      const state = (await db.query('select password_hash,session_version from admin_security_state where singleton')).rows[0];
      res.writeHead(200, {'content-type':'application/json'}); res.end(JSON.stringify(state)); return;
    }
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
  const base = "http://127.0.0.1:8096";
  vite = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "dev",
      "--host",
      "127.0.0.1",
      "--port",
      "8096",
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
        ADMIN_SESSION_SECRET: adminSecret,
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
    await db.exec(
      "create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$",
    );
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
      if (checkpoint.startsWith("Day 2")) {
        await page.locator('[data-result="not_valid_today"]').waitFor();
        await page.getByRole("button", { name: "Scan next", exact: true }).click();
        await db.exec(
          "create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-19 12:00:00+05:30'::timestamptz$$",
        );
        await page
          .getByLabel("Or paste the secure QR link/code", { exact: true })
          .fill(r.pass_token);
        await page.getByRole("button", { name: "Verify & admit", exact: true }).click();
      }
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
    if (width === 390) {
      const cameraPass = await register();
      const cameraQr = await QRCode.toDataURL(
        "https://www.cognitoresources.in.net/pass/" + cameraPass.pass_token,
        { width: 720, margin: 4, errorCorrectionLevel: "M" },
      );
      await page.evaluate(async (source) => {
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: async () => {
            const img = new Image();
            img.src = source;
            await img.decode();
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 720;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0);
            const media = canvas.captureStream(10);
            const timer = setInterval(() => ctx.drawImage(img, 0, 0), 100);
            media.getTracks()[0].addEventListener("ended", () => clearInterval(timer));
            return media;
          },
        });
      }, cameraQr);
      await page.getByRole("button", { name: "Start scanner", exact: true }).click();
      await page.locator('[data-result="accepted"]').waitFor({ timeout: 15000 });
      assert.match(
        await page.locator(".scanner-recorded-by").innerText(),
        /Synthetic Gate Coordinator/,
      );
      await page.getByRole("button", { name: "Scan next", exact: true }).click();
      await page.evaluate(() =>
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: async () => {
            throw new DOMException("Synthetic denial", "NotAllowedError");
          },
        }),
      );
      await page.getByRole("button", { name: "Start scanner", exact: true }).click();
      await page.getByText(/Camera permission was denied/).waitFor();
      const failurePass = await register();
      await page.route("**/_serverFn/**", (route) => route.abort("failed"));
      await page
        .getByLabel("Or paste the secure QR link/code", { exact: true })
        .fill(failurePass.pass_token);
      await page.getByRole("button", { name: "Verify & admit", exact: true }).click();
      await page.locator('[data-result="server_error"]').waitFor();
      await page.unroute("**/_serverFn/**");
      assert.equal(
        await value(
          "select count(*)::int v from admission_entitlements where registration_id=$1 and status='used'",
          [failurePass.id],
        ),
        0,
      );
      await page.getByRole("button", { name: "Scan next", exact: true }).click();
    }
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
  // Successful owner and organiser reads cross the real server functions and SQL RPCs.
  await db.query('insert into auth.users(id) values($1)', [ownerId]);
  await db.query("insert into profiles(id,email,full_name,college,year_of_study,city) values($1,'owner@example.invalid','Synthetic Owner','College','First Year','Patna')", [ownerId]);
  const owned = (await db.query("insert into registrations(user_id,full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition,selected_events,delegate_id) values($1,'Synthetic Owner','owner@example.invalid','9876543210','College','paid',true,'2026','[]','CRB26-OWN123') returning id,delegate_id", [ownerId])).rows[0];
  const otherOwner = randomUUID();
  await db.query('insert into auth.users(id) values($1)', [otherOwner]);
  await db.query("insert into profiles(id,email,full_name,college,year_of_study,city) values($1,'other@example.invalid','Other Owner','College','First Year','Patna')", [otherOwner]);
  await db.query("insert into registrations(user_id,full_name,email,phone,college,payment_status,delegate_pass_included,fest_edition,selected_events,delegate_id) values($1,'Other Owner','other@example.invalid','9876543210','College','paid',true,'2026','[]','CRB26-OTH123')", [otherOwner]);
  assert.equal((await value("select pass_admission_days($1,'CRB26-OTH123') v",[otherOwner])).days.length,3);
  await db.exec("create or replace function public.admission_clock() returns timestamptz language sql volatile as $$select '2026-12-18 12:00:00+05:30'::timestamptz$$");
  const ownerPage = await browser.newPage();
  ownerPage.on('console', message => { if(message.type() === 'error') console.log('Owner browser: ' + message.text()); });
  ownerPage.on('requestfailed', request => console.log('Owner request failed: ' + new URL(request.url()).pathname + ' ' + request.failure()?.errorText));
  await ownerPage.goto(base + '/events');
  await ownerPage.evaluate(async ({token,delegateId,user,api}) => {
    // Seed a synthetic signed-in session; server getClaims/getUser still validate it
    // through the local identity adapter. Keep production CSP unchanged.
    localStorage.setItem(`sb-${new URL(api).hostname.split('.')[0]}-auth-token`, JSON.stringify({
      access_token:token,refresh_token:'synthetic-only',token_type:'bearer',expires_in:3600,
      expires_at:Math.floor(Date.now()/1000)+3600,user,
    }));
    const {default:React} = await import('/node_modules/.vite/deps/react.js');
    const {default:ReactDOM} = await import('/node_modules/.vite/deps/react-dom_client.js');
    const {PassAdmissionDays} = await import('/src/components/auth/PassAdmissionDays.tsx');
    const holder = document.createElement('div'); holder.id='owner-status-check'; document.body.append(holder);
    ReactDOM.createRoot(holder).render(React.createElement(PassAdmissionDays,{delegateId,demo:false}));
  }, {token:ownerToken,delegateId:owned.delegate_id,user:ownerUser,api});
  const ownerStatus = ownerPage.locator('#owner-status-check');
  await ownerStatus.getByText('Ready today', {exact:true}).waitFor();
  assert.equal(await ownerStatus.getByText('Upcoming', {exact:true}).count(),2);
  await db.query("update admission_entitlements set status='used',checked_in_at=admission_clock(),checked_in_gate='Gate A' where registration_id=$1 and event_key='day:2026-12-18'",[owned.id]);
  await ownerStatus.getByRole('button',{name:'Refresh entry status'}).click();
  await ownerStatus.getByText('Checked in',{exact:true}).waitFor();
  assert.equal(await ownerPage.evaluate(async () => {
    const {getPassAdmissionDays} = await import('/src/lib/pass-admission.functions.ts');
    return getPassAdmissionDays({data:{delegateId:'CRB26-OTH123'}});
  }),null);
  const event = new H3Event(new Request(base));
  const config = {name:'cerebrexia-ops-v4',password:adminSecret};
  const version = await value('select session_version v from admin_security_state where singleton');
  await updateSession(event,config,{authenticated:true,credentialVersion:version,sessionId:randomUUID(),issuedAt:Date.now(),lastSeenAt:Date.now()});
  await ownerPage.context().addCookies([{name:config.name,value:await sealSession(event,config),url:base,httpOnly:true,sameSite:'Strict'}]);
  const history = await ownerPage.evaluate(async () => {
    const {getStaffScanLogs} = await import('/src/lib/staff.functions.ts');
    return getStaffScanLogs({data:{page:1,event:'day:2026-12-18',date:'2026-12-18',gate:'Gate A',staff:'',query:'Synthetic Participant'}});
  });
  assert.ok(history.total > 0);
  assert.ok(history.records.every(r => r.gate === 'Gate A' && r.event_key === 'day:2026-12-18' && r.participantName === 'Synthetic Participant'));
  assert.ok(history.records.some(r => r.originalStaffName === 'Synthetic Gate Coordinator'));
  await ownerPage.context().clearCookies();
  const denied = await ownerPage.evaluate(async () => {
    const {getStaffScanLogs} = await import('/src/lib/staff.functions.ts');
    try { await getStaffScanLogs({data:{page:1,event:''}}); return false; } catch { return true; }
  });
  assert.equal(denied,true,'organiser history requires a valid session');
  checks.push({authenticatedOwnerStatus:true,ownerRefresh:true,nonOwnerDenied:true,authenticatedFilteredHistory:true,anonymousHistoryDenied:true});
  await ownerPage.close();
  // The rendered pass QR, enlarged view and downloaded PNG must remain identical.
  for (const width of [320, 390, 820, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 960 } });
    await page.goto(base + "/profile?preview=tickets");
    await page.locator(".festival-pass-qr-button img").waitFor();
    await page.locator(".pass-day-grid").waitFor();
    assert.equal(await page.locator(".pass-day-grid li").count(), 3);
    assert.ok(
      await page
        .locator(".pass-admission-days")
        .innerText()
        .then((t) => t.includes("18–20 December 2026")),
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page
      .locator(".festival-pass")
      .screenshot({ path: join(artifacts, "personal-pass-" + width + ".png") });
    const src = await page.locator(".festival-pass-qr-button img").getAttribute("src");
    await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).click();
    assert.equal(await page.locator(".festival-qr-full").getAttribute("src"), src);
    if (width === 390) {
      const download = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download QR image" }).click();
      await (await download).saveAs(join(artifacts, "personal-qr.png"));
      // Decode actual generated PNG pixels with the production decoder, not a mock payload.
      const decoded = await page.evaluate(async (source) => {
        const { BrowserQRCodeReader } = await import("/node_modules/.vite/deps/@zxing_browser.js");
        return (await new BrowserQRCodeReader().decodeFromImageUrl(source)).getText();
      }, src);
      assert.equal(
        decoded,
        "https://www.cognitoresources.in.net/pass/f6ff99e0-e610-4466-961d-91bc9d49da60",
      );
      await page.screenshot({ path: join(artifacts, "enlarged-qr-phone.png") });
    }
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /PASS 1 Individual Events/i }).click();
    assert.equal(await page.locator(".festival-pass-qr-button").count(), 0);
    if (width === 390) {
      // Exercise the actual day-status component with an unavailable network.
      // It must show unknown status, never an invented "Ready today" admission.
      await page.route("**/_serverFn/**", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 450));
        await route.abort("failed");
      });
      await page.evaluate(async () => {
        const { default: React } = await import("/node_modules/.vite/deps/react.js");
        const { default: ReactDOM } = await import("/node_modules/.vite/deps/react-dom_client.js");
        const { PassAdmissionDays } = await import("/src/components/auth/PassAdmissionDays.tsx");
        const holder = document.createElement("div");
        holder.id = "status-failure-check";
        document.body.append(holder);
        ReactDOM.createRoot(holder).render(
          React.createElement(PassAdmissionDays, { delegateId: "CRB26-ABC123", demo: false }),
        );
      });
      const status = page.locator("#status-failure-check");
      await status.getByText("Checking…", { exact: true }).first().waitFor();
      await status.getByRole("alert").waitFor();
      assert.equal(await status.locator('[data-entry-status="unknown"]').count(), 3);
      assert.equal(await status.getByText("Ready today", { exact: true }).count(), 0);
      await status.getByRole("button", { name: "Refresh entry status" }).click();
      await status.getByText("Checking…", { exact: true }).first().waitFor();
      await status.getByRole("alert").waitFor();
      checks.push({
        passStatusLoadingAndFailure: true,
        refreshRetry: true,
        inventedAdmission: false,
      });
    }
    await page.close();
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
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page
      .locator("section.staff-manager")
      .screenshot({ path: join(artifacts, "entry-history-" + width + ".png") });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
  }
  await page.getByRole("button", { name: "Group review", exact: true }).click();
  await page.getByRole("heading", { name: "Group participant review", exact: true }).waitFor();
  assert.equal(await page.locator(".staff-pagination").count(), 0);
  await writeFile(join(artifacts, "checks.json"), JSON.stringify(checks, null, 2));
  console.log("QR BROWSER VERIFIED");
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
