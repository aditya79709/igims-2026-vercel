import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Local presentation checks only. Never submits an account, payment or registration.
const base = "http://127.0.0.1:8083";
const dir = new URL("../artifacts/liquid-navigation/", import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
async function check(name, action) {
  try {
    const evidence = await action();
    results.push({ name, passed: true, evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, passed: false, error: error.message });
    throw error;
  }
}
async function settled(page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .querySelector(".site-navbar-dock")
        .getAnimations()
        .map((a) => a.finished),
    ),
  );
}
async function bounds(page) {
  return page.evaluate(() => {
    const dock = document.querySelector(".site-navbar-dock");
    const rect = dock.getBoundingClientRect();
    const header = document.querySelector(".site-header");
    const controls = [
      ...dock.querySelectorAll(
        ".site-navbar-brand, .site-desktop-nav-link, .site-navbar-utility, .site-navbar-register, .site-menu-trigger",
      ),
    ]
      .map((node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width && rect.height)
      .map(({ node, rect }) => ({
        name: node.textContent.trim(),
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      }));
    return {
      x: rect.x,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
      radius: parseFloat(getComputedStyle(dock).borderTopLeftRadius),
      blur: getComputedStyle(dock).backdropFilter,
      overflow: document.documentElement.scrollWidth - innerWidth,
      headerBackground: getComputedStyle(header).backgroundColor,
      headerTransition: getComputedStyle(header).viewTransitionName,
      dockTransition: getComputedStyle(dock).viewTransitionName,
      controls,
    };
  });
}
function assertFit(data, width) {
  assert.ok(data.x >= 0 && data.right <= width && data.overflow <= 1);
  for (const a of data.controls) {
    assert.ok(a.left >= data.x && a.right <= data.right + 1, `Control clipped: ${a.name}`);
    assert.ok(a.bottom - a.top >= 36, `Undersized control: ${a.name}`);
    for (const b of data.controls)
      if (a !== b) {
        const overlaps =
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        assert.ok(!overlaps, `Overlap: ${a.name} / ${b.name}`);
      }
  }
}
try {
  for (const [width, height] of [
    [320, 844],
    [360, 844],
    [390, 844],
    [768, 1024],
    [820, 1000],
    [844, 390],
    [1024, 768],
    [1280, 900],
    [1366, 900],
    [1440, 1000],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 500,
      hasTouch: width < 1280,
      deviceScaleFactor: 1,
    });
    await context.addInitScript(() => {
      sessionStorage.setItem("cerebrexia:entrance-seen", "1");
      sessionStorage.setItem("cerebrexia:opening-google-prompt-dismissed", "1");
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator(".liquid-navigation").waitFor();
    await page.waitForFunction(() =>
      Boolean(document.querySelector("#hero")?.dataset.guardianMotion),
    );
    await page.waitForFunction(
      () => document.querySelector(".guardian-environment-image").complete,
    );
    let expanded;
    await check(`expanded glass ${width}x${height}`, async () => {
      await settled(page);
      await page.waitForFunction(() =>
        [...document.querySelectorAll(".site-header .nav-item-in")]
          .filter((node) => node.getBoundingClientRect().width > 0)
          .every((node) => Number(getComputedStyle(node).opacity) >= 0.99),
      );
      expanded = await bounds(page);
      assertFit(expanded, width);
      assert.equal(expanded.headerBackground, "rgba(0, 0, 0, 0)");
      assert.equal(expanded.headerTransition, "none");
      assert.equal(expanded.dockTransition, "cerebrexia-navigation");
      assert.ok(expanded.blur.includes(width < 640 ? "12px" : width < 1280 ? "13px" : "22px"));
      const edges = await page.evaluate(() => ({
        backdropTop: parseFloat(
          getComputedStyle(document.querySelector(".guardian-environment")).top,
        ),
        mediaMask: getComputedStyle(document.querySelector(".hero-guardian-art")).maskImage,
      }));
      assert.equal(edges.backdropTop, 0);
      assert.ok(
        width >= 1440 ? edges.mediaMask.startsWith("linear-gradient") : edges.mediaMask === "none",
      );
      return { ...expanded, edges };
    });
    if ([390, 820, 1440].includes(width))
      await page.screenshot({ path: fileURLToPath(new URL(`top-${width}.png`, dir)) });
    await check(`scroll compression and near-top expansion ${width}x${height}`, async () => {
      await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
      await page.waitForFunction(
        () => document.querySelector("header").dataset.glassCompact === "true",
      );
      await settled(page);
      const compact = await bounds(page);
      assertFit(compact, width);
      assert.ok(compact.width < expanded.width && compact.height <= expanded.height);
      assert.ok(compact.radius >= expanded.radius);
      if ([390, 820, 1440].includes(width))
        await page.screenshot({ path: fileURLToPath(new URL(`scrolled-${width}.png`, dir)) });
      await page.evaluate(() => scrollTo({ top: 300, behavior: "instant" }));
      await page.waitForFunction(
        () => document.querySelector("header").dataset.scrollHidden === "false",
      );
      assert.equal(await page.locator(".site-header").getAttribute("data-glass-compact"), "true");
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForFunction(
        () => document.querySelector("header").dataset.glassCompact === "false",
      );
      await settled(page);
      assert.equal(Math.round((await bounds(page)).width), Math.round(expanded.width));
      return {
        expanded: expanded.width,
        compressed: compact.width,
        compressedHeight: compact.height,
      };
    });
    if (width < 1280)
      await check(`mobile/tablet menu fits, scrolls and closes ${width}x${height}`, async () => {
        await page.getByRole("button", { name: "Toggle menu" }).click();
        const menu = page.getByRole("dialog", { name: "Site navigation" });
        await menu.waitFor({ state: "visible" });
        await menu.evaluate((node) =>
          Promise.allSettled(node.getAnimations().map((a) => a.finished)),
        );
        await settled(page);
        const layout = await menu.evaluate((e) => ({
          box: e.getBoundingClientRect().toJSON(),
          scroll: e.scrollHeight,
          client: e.clientHeight,
          locked: document.body.style.overflow,
        }));
        assert.ok(layout.box.y >= (await bounds(page)).bottom);
        assert.ok(layout.box.bottom <= height && layout.box.x >= 0 && layout.box.right <= width);
        assert.equal(layout.locked, "hidden");
        for (const label of [/Partner With Us/i, /My Pass/i, /Register as a Delegate/i]) {
          const link = menu.getByRole("link", { name: label });
          await link.scrollIntoViewIfNeeded();
          assert.ok(await link.isVisible());
        }
        if (width === 390)
          await page.screenshot({ path: fileURLToPath(new URL("menu-390.png", dir)) });
        await page.keyboard.press("Escape");
        await menu.waitFor({ state: "hidden" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
          "Toggle menu",
        );
        assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");
        return layout;
      });
    if (width === 1440)
      await check("desktop pronites dropdown still navigates", async () => {
        const link = page
          .locator(".site-desktop-command")
          .getByRole("link", { name: /^Pronites$/i });
        await link.hover();
        await page.getByRole("link", { name: /Opening Night 18 December 2026/i }).click();
        await page.waitForURL(/\/pronites#opening-night/);
        await page.locator("#hero").waitFor({ state: "detached" });
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.waitForFunction(
          () => document.querySelector(".site-header")?.dataset.scrollHidden === "false",
        );
        await page.getByRole("link", { name: "Go to CEREBREXIA home" }).click();
        await page.waitForURL(`${base}/`);
        await page.locator("#hero").waitFor();
        return "Dropdown, hash navigation and brand home link passed";
      });
    assert.deepEqual(errors, []);
    await context.close();
  }
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    contrast: "more",
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("cerebrexia:opening-google-prompt-dismissed", "1"),
  );
  const page = await context.newPage();
  await page.goto(base);
  await check("reduced motion and increased contrast fallback", async () => {
    const material = await page.locator(".site-navbar-dock").evaluate((e) => ({
      blur: getComputedStyle(e).backdropFilter,
      background: getComputedStyle(e).backgroundColor,
      transition: getComputedStyle(e).transitionDuration,
    }));
    assert.equal(material.blur, "none");
    assert.equal(material.background, "rgb(16, 16, 19)");
    assert.equal(material.transition, "0s");
    return material;
  });
  await context.close();
} finally {
  await writeFile(new URL("results.json", dir), JSON.stringify(results, null, 2));
  await browser.close();
}
