import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { chromium } from "playwright";

// No customer writes, check-ins, payments, messages, exports or screenshots of personal data.
// Optional organiser verification performs one legitimate login; it does not log out other organisers.
const [base, output, mode] = process.argv.slice(2);
assert.match(
  base,
  /^https:\/\/(www\.cognitoresources\.in\.net|published-cerebrexia-2026-[a-z0-9-]+\.vercel\.app)$/,
);
assert.ok(output);
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
try {
  for (const width of [390, 820, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const path of [
      "/",
      "/events",
      "/register",
      "/profile",
      "/accommodation",
      "/pronites",
      "/schedule",
      "/cerebrexia-ops?preview=dashboard",
    ]) {
      const response = await page.goto(base + path, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      assert.equal(response.status(), 200);
      await page.locator("h1").first().waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      if (path.startsWith("/cerebrexia-ops")) {
        assert.equal(
          await page.getByRole("navigation", { name: "Admin dashboard sections" }).count(),
          0,
        );
        assert.match(response.headers()["cache-control"], /no-store/);
        await page.getByRole("button", { name: "Sign in securely", exact: true }).waitFor();
      }
      results.push({ width, path, layout: true, noPageErrors: true });
    }
    await context.close();
    console.log(`PASS ${width}px public routes and anonymous organiser denial`);
  }
  if (mode === "--organiser-read-only") {
    assert.equal(
      base,
      "https://www.cognitoresources.in.net",
      "Production organiser origins must stay canonical",
    );
    const env = parseEnv(await readFile(".vercel/.env.production.local", "utf8"));
    if (env.ADMIN_DASHBOARD_PASSWORD === "[SENSITIVE]" || !env.ADMIN_DASHBOARD_PASSWORD) {
      results.push({
        organiserAuthenticatedCheck: "not_run",
        reason: "Vercel protects exported credentials; a private organiser sign-in is required",
      });
      console.log(
        "NOT RUN live authenticated organiser check: exported password is protected. No login was attempted.",
      );
      process.exitCode = 2;
    } else {
      assert.ok(env.ADMIN_DASHBOARD_PASSWORD.length >= 16);
      const context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(base + "/cerebrexia-ops", { waitUntil: "domcontentloaded" });
      await page.getByLabel("Admin password", { exact: true }).fill(env.ADMIN_DASHBOARD_PASSWORD);
      await page.getByRole("button", { name: "Sign in securely", exact: true }).click();
      await page
        .getByRole("heading", { name: "Festival at a glance", exact: true })
        .waitFor({ timeout: 30000 });
      assert.equal(await page.locator(".ops-kpi").count(), 4);
      await page.locator(".recharts-line-curve").first().waitFor();
      await page.getByText("View daily figures", { exact: true }).click();
      assert.equal(await page.locator(".ops-data-scroll tbody tr").count(), 30);
      const nav = page.getByRole("navigation", { name: "Admin dashboard sections" });
      for (const section of [
        "Accounts",
        "Registrations",
        "Team & Entry",
        "Sponsors",
        "Coupons",
        "Website messages",
        "Email deliveries",
        "Audit log",
        "System health",
      ]) {
        await nav.getByRole("button", { name: new RegExp("^" + section) }).click();
        await page.waitForTimeout(350);
        assert.equal(
          await page.getByRole("heading", { name: "This page didn't load", exact: true }).count(),
          0,
        );
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        );
        results.push({ organiserSection: section, readOnlyLoaded: true });
      }
      assert.deepEqual(errors, []);
      await context.close();
      console.log(
        "PASS live organiser login, real analytics, daily table and all nine sections (read-only)",
      );
    }
  }
} finally {
  await browser.close();
  await writeFile(output, JSON.stringify({ base, results }, null, 2));
}
