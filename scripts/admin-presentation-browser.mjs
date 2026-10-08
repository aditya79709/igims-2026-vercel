import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = "http://127.0.0.1:8083";
const output = "output/playwright/admin-presentation";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 960 },
      reducedMotion: "reduce",
    });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === base && route.request().method() === "GET"
        ? route.continue()
        : route.abort(),
    );
    await page.goto(`${base}/cerebrexia-ops?preview=dashboard&section=audit`, {
      waitUntil: "load",
    });
    const panel = page.getByRole("region", { name: "Admin activity history", exact: true });
    const record = panel.getByRole("article").first();
    await record.getByRole("heading", { name: "Coupon updated", exact: true }).waitFor();
    // Native details can open before hydration. Start the interaction sequence
    // once the component's client-ready Copy control becomes enabled.
    await page.waitForFunction(() => {
      const button = document.querySelector(
        '.ops-audit-record button[aria-label="Copy target ID"]',
      );
      return button && !button.disabled;
    });
    assert.equal(await record.locator(".ops-audit-details").getAttribute("open"), null);
    const details = record.getByText("View details", { exact: true });
    await details.focus();
    await page.keyboard.press("Enter");
    assert.ok(await record.getByText("Display name", { exact: true }).isVisible());
    assert.ok(await record.getByText("Code replaced", { exact: true }).isVisible());
    assert.ok(await record.getByText("No", { exact: true }).isVisible());
    assert.equal(await record.locator("pre").isVisible(), false);
    const id = await record.locator(".ops-audit-id code").textContent();
    await page.bringToFront();
    await record.getByRole("button", { name: "Copy target ID" }).click();
    await record
      .getByText("ID copied", { exact: true })
      .waitFor({ timeout: 5000 })
      .catch(async () => {
        throw new Error(
          `Copy did not finish: ${await record.innerText()}; document focused: ${await page.evaluate(() => document.hasFocus())}`,
        );
      });
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), id);
    await record.getByText("View data format", { exact: true }).click();
    const source = JSON.parse(await record.locator("pre").innerText());
    assert.deepEqual(source, {
      preview: true,
      displayName: "Delegate launch offer",
      codeReplaced: false,
      active: true,
    });
    await record.getByText("View data format", { exact: true }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if ([390, 1440].includes(width))
      await panel.screenshot({
        path: `${output}/audit-${width}.png`,
        // Component capture only: omit the fixed navigation that otherwise
        // overlays the top of this long, automatically scrolled element.
        style: ".site-header { visibility: hidden !important; }",
      });
    await page.getByRole("textbox", { name: "Search admin activity" }).fill("Coupon updated");
    assert.equal(await panel.getByRole("article").count(), 1);
    await page.getByRole("combobox", { name: "Audit target" }).selectOption("session");
    await page.getByText("No admin actions match these filters.").waitFor();
    assert.equal(await panel.getByRole("article").count(), 0);
    await page.getByRole("combobox", { name: "Audit target" }).selectOption("all");
    await record.waitFor();

    // Render the same production components with explicit edge cases, no server activity.
    await page.route("**/__admin-presentation", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/styles.css?direct"></head><body><div id="fixture"></div></body></html>',
      }),
    );
    await page.goto(`${base}/__admin-presentation`);
    await page.evaluate(async () => {
      const refresh = (await import("/@react-refresh")).default;
      refresh.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
      (await import("/scripts/admin-presentation-fixture.jsx")).mountFixture();
    });
    await page.getByText("View details", { exact: true }).click();
    await page.getByText("View data format", { exact: true }).click();
    const data = JSON.parse(await page.locator("pre").innerText());
    assert.equal(data.displayName, "Delegate launch offer [A] (students)");
    assert.equal(data.reason, "");
    assert.equal(data.unset, null);
    assert.equal(data.amount, 1500.75);
    assert.deepEqual(data.emptyList, []);
    assert.deepEqual(data.list.slice(0, 3), ["[Day 1]", 0, false]);
    assert.equal(data.list[3].amount, 0);
    assert.equal(data.list[3].nested.reason, "<script>window.injected = true</script>");
    assert.equal(await page.evaluate(() => window.injected), undefined);
    assert.doesNotMatch(await page.locator("body").innerText(), /DO-NOT-DISPLAY/);
    await page.getByText("Confidential fields are hidden.").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if ([390, 1440].includes(width))
      await page.locator(".ops-audit-record").screenshot({ path: `${output}/nested-${width}.png` });

    await page.evaluate(() => window.__adminRender({ pagination: { loading: true } }));
    await page.getByText("Loading activity…", { exact: true }).waitFor();
    const orb = page.locator('[data-loading-orb="20"] canvas');
    await orb.waitFor();
    const still = await orb.evaluate((node) => node.toDataURL());
    await page.waitForTimeout(100);
    assert.equal(await orb.evaluate((node) => node.toDataURL()), still);
    await page.evaluate(() => window.__adminRender({ pagination: { loading: false } }));
    await page.locator("[data-loading-orb]").waitFor({ state: "detached" });
    await page.evaluate(() =>
      window.__adminRender({ pagination: { loading: false, error: "Could not load records." } }),
    );
    await page.getByRole("alert").waitFor();
    assert.equal(await page.locator("[data-loading-orb]").count(), 0);
    assert.ok(await page.getByRole("button", { name: "Next", exact: true }).isDisabled());
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    assert.equal(await page.evaluate(() => window.__retried), true);
    await page.evaluate(() =>
      Object.defineProperty(navigator.clipboard, "writeText", {
        configurable: true,
        value: async () => {
          throw new Error("Clipboard denied");
        },
      }),
    );
    await page.getByRole("button", { name: "Copy target ID" }).click();
    await page.getByText("Copy unavailable. Select the ID to copy it.").waitFor();
    assert.deepEqual(errors, []);
    results.push({
      width,
      selectionAndCopy: true,
      semanticValues: true,
      confidentialFieldsExcluded: true,
      loadingEnds: true,
      noPageErrors: true,
    });
    await context.close();
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(`ADMIN PRESENTATION VERIFIED (${results.length} screen sizes)`);
} finally {
  await browser.close();
}
