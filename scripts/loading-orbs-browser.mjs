import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Local, synthetic UI fixtures only. Never calls authentication, payments or admission APIs.
const base = new URL("http://127.0.0.1:8083");
const output = new URL("../output/playwright/loading-orbs/", import.meta.url);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const evidence = [];

async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set();
    window.requestAnimationFrame = (fn) => {
      const id = raf((time) => {
        pending.delete(id);
        fn(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    window.__pendingFrames = () => pending.size;
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === base.origin ? route.continue() : route.abort();
  });
  await page.route("**/__loading-orbs-check", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/styles.css?direct"></head><body style="margin:0;background:#0d0d0f;color:#f5f2ed"><main id="fixture" style="max-width:620px;margin:32px auto;padding:24px"></main></body></html>',
    }),
  );
  await page.goto(new URL("/__loading-orbs-check", base).href);
  await page.evaluate(async () => {
    const refresh = (await import("/@react-refresh")).default;
    refresh.injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => (type) => type;
    window.__vite_plugin_react_preamble_installed__ = true;
    const { mountFixture } = await import("/scripts/loading-orbs-fixture.jsx");
    mountFixture();
  });
  return { context, page, errors };
}
const render = async (page, options = {}) => {
  await page.evaluate((value) => window.__orbRender(value), options);
  await page.waitForTimeout(180);
};
const pixels = (page) =>
  page.locator('[data-loading-orb="64"] canvas').evaluate((canvas) => {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0,
      ink = 0;
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) {
        painted++;
        ink += data[i];
      }
    return { painted, ink: ink / painted, width: canvas.width, image: canvas.toDataURL() };
  });

try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    const { context, page, errors } = await fixture({
      viewport: { width, height },
      deviceScaleFactor: 3,
      colorScheme: "light",
    });
    await render(page);
    for (const size of [20, 64]) {
      const box = await page.locator(`[data-loading-orb="${size}"]`).boundingBox();
      assert.equal(box.width, size);
      assert.equal(box.height, size);
    }
    assert.ok((await pixels(page)).painted > 0, "Canvas must actually paint dots");
    assert.equal((await pixels(page)).width, 128, "DPR must be capped at 2");
    assert.equal(
      await page.locator('[role="img"]:not([aria-hidden="true"])').count(),
      0,
      "Visible status supplies the announcement, not duplicate canvas labels",
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if ([390, 1440].includes(width))
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-loading.png`, output)) });
    await render(page, { pending: false });
    assert.equal(await page.locator("[data-loading-orb]").count(), 0);
    await render(page, { pending: false, error: "Connection unavailable. Retry when ready." });
    assert.equal(await page.locator("[data-loading-orb]").count(), 0);
    assert.equal(await page.getByRole("alert").count(), 1);
    assert.deepEqual(errors, []);
    await context.close();
    evidence.push(`Responsive loading / success / error ${width}x${height}`);
  }

  const { context, page, errors } = await fixture({ reducedMotion: "reduce" });
  await render(page);
  const still = await pixels(page);
  await page.waitForTimeout(300);
  assert.equal((await pixels(page)).image, still.image, "Reduced motion must be static");
  await render(page, { theme: "light" });
  const light = await pixels(page);
  assert.ok(light.painted > 0);
  assert.notEqual(still.image, light.image, "Dark/light palettes must remain distinct");
  for (const mode of ["pagination", "signin"]) {
    await render(page, { mode });
    assert.equal(await page.locator("[data-loading-orb]").count(), 1);
    await render(page, { mode, pending: false, error: "Local request failed. Please retry." });
    assert.equal(await page.locator("[data-loading-orb]").count(), 0);
    assert.equal(await page.getByRole("alert").count(), 1);
    assert.equal(
      await page
        .getByRole("button", { name: mode === "pagination" ? "Retry" : "Continue with Google" })
        .isEnabled(),
      true,
    );
  }
  await render(page, { mode: "pass", locked: true });
  assert.equal(
    await page.locator("[data-loading-orb]").count(),
    0,
    "Locked passes are not loading",
  );
  assert.ok(await page.getByText("QR locked until confirmation").isVisible());
  await page.evaluate(() => window.__orbConfigureQr(true));
  await render(page, { mode: "pass" });
  assert.equal(await page.locator("[data-loading-orb]").count(), 1);
  await page.getByText("QR could not load").waitFor();
  assert.equal(await page.locator("[data-loading-orb]").count(), 0);
  await page.evaluate(() => (window.__orbQrFail = false));
  await page.getByRole("button", { name: "Retry QR" }).click();
  await page.getByRole("status").filter({ hasText: "Preparing your QR" }).waitFor();
  await page.getByRole("button", { name: "Enlarge entry QR" }).waitFor();
  assert.equal(await page.locator("[data-loading-orb]").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
  evidence.push(
    "Reduced motion, monochrome themes, pagination/sign-in errors, locked pass and QR failure/retry/success",
  );

  const lifecycle = await fixture();
  await render(lifecycle.page);
  const first = (await pixels(lifecycle.page)).image;
  await lifecycle.page.waitForTimeout(250);
  assert.notEqual((await pixels(lifecycle.page)).image, first, "Pending orb animates");
  await render(lifecycle.page, { paused: true });
  const frozen = (await pixels(lifecycle.page)).image;
  await lifecycle.page.waitForTimeout(250);
  assert.equal((await pixels(lifecycle.page)).image, frozen);
  await render(lifecycle.page);
  await lifecycle.page
    .locator("#fixture")
    .evaluate((el) => (el.style.transform = "translateY(3000px)"));
  await lifecycle.page.waitForTimeout(180);
  const offscreen = (await pixels(lifecycle.page)).image;
  await lifecycle.page.waitForTimeout(250);
  assert.equal((await pixels(lifecycle.page)).image, offscreen, "Offscreen animation pauses");
  assert.equal(await lifecycle.page.evaluate(() => window.__pendingFrames()), 0);
  await lifecycle.page.locator("#fixture").evaluate((el) => (el.style.transform = ""));
  await lifecycle.page.waitForTimeout(180);
  await lifecycle.page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await lifecycle.page.waitForTimeout(180);
  assert.equal(
    await lifecycle.page.evaluate(() => window.__pendingFrames()),
    0,
    "Hidden-page handler cancels frames",
  );
  await lifecycle.page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await lifecycle.page.waitForTimeout(180);
  assert.ok(
    (await lifecycle.page.evaluate(() => window.__pendingFrames())) > 0,
    "Visible page resumes",
  );
  await lifecycle.page.evaluate(() => window.__orbUnmount());
  await lifecycle.page.waitForTimeout(150);
  assert.equal(await lifecycle.page.locator("canvas").count(), 0);
  assert.equal(
    await lifecycle.page.evaluate(() => window.__pendingFrames()),
    0,
    "Unmount leaves no animation callbacks",
  );
  assert.deepEqual(lifecycle.errors, []);
  await lifecycle.context.close();
  evidence.push("Animation, explicit pause, offscreen pause and unmount");
  await fs.writeFile(new URL("results.json", output), JSON.stringify(evidence, null, 2));
  console.log(`Loading orb browser checks passed (${evidence.length} groups)`);
} finally {
  await browser.close();
}
