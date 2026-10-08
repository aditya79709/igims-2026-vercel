import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";

// Read-only release checks: no sign-in, registration, payment or email submission.
const [base, output] = process.argv.slice(2);
assert.match(
  base,
  /^https:\/\/(www\.cognitoresources\.in\.net|published-cerebrexia-2026-[a-z0-9-]+\.vercel\.app)$/,
);
assert.ok(output);
const results = [];
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  for (const width of [390, 820, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(base + "/team/scanner", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    assert.equal(response.status(), 200);
    const headers = response.headers();
    assert.match(headers["permissions-policy"], /camera=\(self\)/);
    assert.match(headers["cache-control"], /no-store/);
    assert.match(headers["x-robots-tag"], /noindex/);
    assert.equal(headers["referrer-policy"], "no-referrer");
    await page.getByRole("heading", { name: "Check-in Team Login", exact: true }).waitFor();
    await page.getByLabel("Username", { exact: true }).waitFor();
    await page.getByLabel("Password", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Sign in to scanner", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Start scanner", exact: true }).count(), 0);
    assert.equal(await page.locator("video").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({ width, route: "/team/scanner", privateHeaders: true, anonymousDenied: true });
    console.log(`PASS ${width} scanner sign-in, camera policy, private headers, no overflow`);

    const profile = await page.goto(base + "/profile?preview=tickets", {
      waitUntil: "domcontentloaded",
    });
    assert.equal(profile.status(), 200);
    assert.match(profile.headers()["permissions-policy"], /camera=\(\)/);
    await page.getByRole("button", { name: /Continue with Google/ }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Preview confirmation animation" }).count(),
      0,
    );
    assert.equal(await page.locator(".festival-pass-qr-button").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({ width, route: "/profile?preview=tickets", productionDemoDisabled: true });
    console.log(`PASS ${width} My Pass sign-in, production demo denied, no overflow`);
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(output, JSON.stringify({ base, results }, null, 2));
}
