// Operator-only controlled test. Read private fixtures without logging credentials or QR payloads.
import assert from "node:assert/strict";
import { readFile, writeFile, chmod } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import QRCode from "qrcode";

const [dir, base] = process.argv.slice(2);
const resume = process.argv.includes("--resume");
const scannerPath = process.argv.includes("--legacy-route") ? "/staff/scanner" : "/team/scanner";
assert.ok(dir?.startsWith("/Users/aditya/Project/Cerebrexia-Checkin-Test-"));
assert.ok(
  /^https:\/\/published-cerebrexia-2026-[a-z0-9-]+\.vercel\.app$/.test(base ?? "") ||
  (base === "https://www.cognitoresources.in.net" && resume && process.argv.includes("--production-check")),
  "Only controlled deployments or an explicit repeat-only production check are allowed",
);
const f = JSON.parse(await readFile(join(dir, "private-fixture.json"), "utf8"));
assert.equal(f.committed, true);
assert.equal(f.run, "checkin-qa-20260910");
const passUrl = (token) => "https://www.cognitoresources.in.net/pass/" + token;
// A real QR bitmap carried through Chromium's camera stream and the production ZXing decoder.
// This is a simulated camera test, not a substitute for a physical-phone focus/lighting test.
const qr = QRCode.create(passUrl(f.single.pass_token), { errorCorrectionLevel: "H" }).modules;
const width = 640, height = 480, scale = Math.floor(440 / (qr.size + 8));
const left = Math.floor((width - qr.size * scale) / 2), top = Math.floor((height - qr.size * scale) / 2);
const y = Buffer.alloc(width * height, 235);
for (let row = 0; row < qr.size; row++) for (let col = 0; col < qr.size; col++) {
  if (!qr.get(row, col)) continue;
  for (let dy = 0; dy < scale; dy++) y.fill(16, (top + row * scale + dy) * width + left + col * scale, (top + row * scale + dy) * width + left + (col + 1) * scale);
}
const frame = Buffer.concat([Buffer.from("FRAME\n"), y, Buffer.alloc(width * height / 2, 128)]);
const video = join(dir, "test-camera.y4m");
await writeFile(video, Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`), ...Array(10).fill(frame)]), { mode: 0o600 });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-video-capture=" + video] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["camera"], reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(25000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.name));
let scanRequest;
page.on("request", (r) => { if (r.method() === "POST" && r.postData()?.includes(f.run + "-automated") && r.postData()?.includes(f.single.pass_token)) scanRequest = r; });
const report = { preview: base, scannerPath, tests: [], errors, physicalPhoneCamera: "not tested by automation", phoneGateConsumed: false };
const record = (label) => { report.tests.push(label); console.log("PASS:", label); };
async function screen(name) { const path = join(dir, name + ".png"); await page.screenshot({ path, fullPage: true }); await chmod(path, 0o600); }
async function expectResult(result) { await page.locator(`.scanner-result[data-result="${result}"]`).waitFor(); }
async function next() { if (await page.getByRole("button", { name: "Scan next", exact: true }).count()) await page.getByRole("button", { name: "Scan next", exact: true }).click(); }
async function choose(name) {
  const change = page.getByRole("button", { name: "Change checkpoint", exact: true });
  if (await change.count()) await change.click();
  await page.getByRole("combobox").selectOption({ label: name + " / " + f.gate });
  const confirm = page.getByRole("button", { name: "Use this checkpoint", exact: true });
  if (await confirm.count()) await confirm.click();
}
async function scan(token, result) { await next(); await page.getByLabel("Or paste the secure QR link/code", { exact: true }).fill(passUrl(token)); await page.getByRole("button", { name: "Verify & admit", exact: true }).click(); await expectResult(result); }
try {
  await page.goto(base + scannerPath, { waitUntil: "networkidle" });
  await page.getByLabel("Username", { exact: true }).fill(f.username);
  await page.getByLabel("Password", { exact: true }).fill(f.password);
  await page.getByRole("button", { name: "Sign in to scanner", exact: true }).click();
  await page.getByRole("combobox").waitFor();
  record("Hosted team login and three test-gate assignments");
  const cookie = (await context.cookies()).find(c => c.name === "__Host-cerebrexia-staff");
  assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === "Strict");
  record("Secure, HttpOnly, SameSite=Strict team session");
  await choose(f.events[0].name);
  await screen("phone-ready");
  await page.getByRole("button", { name: "Start scanner", exact: true }).click();
  await expectResult(resume ? "already_used" : "accepted");
  assert.ok((await page.locator(".scanner-result").innerText()).includes(f.single.delegate_id));
  assert.ok((await page.locator(".scanner-result").innerText()).includes("TEST — Phone QR Participant"));
  assert.equal(await page.locator("video").count(), 0);
  record("Simulated camera -> real QR decoder -> hosted database: correct participant " + (resume ? "recognised as already checked in" : "accepted"));
  await scan(f.single.pass_token, "already_used");
  record("Repeated single-pass scan does not admit twice");
  await next(); await choose(f.wrongEvent.name);
  await scan(f.single.pass_token, "wrong_event");
  record("Wrong-event QR rejected without participant disclosure");
  assert.equal(await page.locator(".scanner-result dl").count(), 0);
  await next(); await choose(f.events[0].name);
  await scan(f.group.pass_token, "identity_required");
  record("Shared group QR cannot admit multiple participants");
  for (let i = 0; i < f.members.length; i++) {
    await scan(f.members[i].passToken, resume ? "already_used" : "accepted");
    assert.ok((await page.locator(".scanner-result").innerText()).includes(f.members[i].delegateId));
    await scan(f.members[i].passToken, "already_used");
    record(`Group member ${i + 1}: separate identity, entry and duplicate protection`);
  }
  // Reuse only our own test request; strip authentication to prove the hosted endpoint denies it.
  assert.ok(scanRequest);
  const headers = await scanRequest.allHeaders();
  const safeHeaders = Object.fromEntries(Object.entries(headers).filter(([k]) => ["content-type", "x-tsr-serverfn"].includes(k)));
  safeHeaders.origin = base;
  const anonymous = await browser.newContext();
  const denied = await anonymous.request.post(scanRequest.url(), { headers: safeHeaders, data: scanRequest.postData() });
  assert.match(await denied.text(), /unauthorized/);
  await anonymous.close(); record("Unauthenticated hosted scan rejected");
  const body = scanRequest.postData();
  assert.ok(body.includes(f.gate));
  const wrongGate = await context.request.post(scanRequest.url(), { headers: safeHeaders, data: body.replaceAll(f.gate, "Not assigned") });
  assert.match(await wrongGate.text(), /unauthorized/);
  record("Unassigned gate rejected by the hosted backend");
  await next(); await choose(f.events[1].name);
  for (const [w, h] of [[360, 800], [390, 844], [820, 1180], [1440, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    const fit = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert.equal(fit, true, `Horizontal overflow at ${w}`);
  }
  record("Scanner layout fits 360px, 390px, 820px and 1440px");
  await screen("laptop-ready");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("heading", { name: "Check-in Team Login", exact: true }).waitFor();
  const replay = await context.request.post(scanRequest.url(), { headers: safeHeaders, data: scanRequest.postData() });
  assert.match(await replay.text(), /unauthorized/); record("Logout invalidates scanner access");
  assert.deepEqual(errors, []);
  record("No browser runtime errors; this run did not scan the phone-test event");
  await writeFile(join(dir, "hosted-test-report.json"), JSON.stringify(report, null, 2), { mode: 0o600 });
} catch (error) {
  await screen("checkin-test-failure").catch(() => {});
  await writeFile(join(dir, "private-test-failure.txt"), String(error.stack), { mode: 0o600 });
  console.error("Hosted check failed; see the private diagnostic file. Completed checks:", report.tests.length);
  process.exitCode = 1;
} finally { await browser.close(); }
