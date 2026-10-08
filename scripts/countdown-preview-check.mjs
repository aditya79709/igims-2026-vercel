import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

// Local-only visual regression: no sign-ins, database access or production requests.
const base = "http://127.0.0.1:8083";
const target = Date.parse("2026-12-18T18:30:00+05:30");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1512, height: 857 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem("cerebrexia:entrance-seen", "1"));
  await page.clock.setFixedTime(new Date(target - 90061000));
  const response = await page.goto(base, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await page.locator('.festival-countdown[aria-busy="false"]').waitFor();
  const digits = page.locator(".festival-countdown-digits");
  const values = () => digits.allTextContents();
  assert.deepEqual(await values(), ["01", "01", "01", "01"]);
  const wordmark = page.getByRole("heading", { name: "CEREBREXIA", level: 1, exact: true });
  assert.equal(await wordmark.count(), 1);
  assert.match(await wordmark.ariaSnapshot(), /heading "CEREBREXIA"/);
  const daysWidth = (
    await page.locator('[data-unit="days"] .festival-countdown-value').boundingBox()
  ).width;
  assert.equal(await page.getByRole("timer").getAttribute("aria-live"), "off");
  const days = await digits.first().elementHandle();
  await page.clock.setFixedTime(new Date(target - 90060000));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-unit="seconds"] .festival-countdown-digits')?.textContent ===
      "00",
  );
  assert.deepEqual(await values(), ["01", "01", "01", "00"]);
  assert.equal(await days.evaluate((element) => element.isConnected), true);
  await page.getByRole("button", { name: "Pause homepage animations" }).click();
  const wordmarkLayers = () =>
    wordmark.evaluate((element) => {
      const base = getComputedStyle(element);
      const shadow = getComputedStyle(element, "::before");
      const face = getComputedStyle(element, "::after");
      return {
        opacity: base.opacity,
        fill: base.webkitTextFillColor,
        filter: base.filter,
        depth: base.textShadow,
        projection: shadow.transform,
        material: face.backgroundImage,
        animations: [base.animationName, shadow.animationName, face.animationName],
      };
    });
  const layeredWordmark = await wordmarkLayers();
  assert.equal(layeredWordmark.opacity, "1");
  assert.notEqual(layeredWordmark.fill, "transparent");
  assert.equal(layeredWordmark.filter, "none");
  assert.notEqual(layeredWordmark.depth, "none");
  assert.notEqual(layeredWordmark.projection, "none");
  assert.match(layeredWordmark.material, /linear-gradient/);
  assert.deepEqual(layeredWordmark.animations, ["none", "none", "home-wordmark-chromatic"]);
  assert.equal(
    await wordmark.evaluate((element) => getComputedStyle(element, "::after").animationPlayState),
    "paused",
  );
  await page.clock.setFixedTime(new Date(target - 90059000));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-unit="seconds"] .festival-countdown-digits')?.textContent ===
      "59",
  );
  assert.deepEqual(await values(), ["01", "01", "00", "59"]);
  const paused = await digits.last().evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.animationName, style.opacity, style.transform];
  });
  assert.deepEqual(paused, ["none", "1", "none"]);
  await page.getByRole("button", { name: "Play homepage animations" }).click();
  assert.equal(
    await digits.last().evaluate((element) => getComputedStyle(element).animationName),
    "home-countdown-settle",
  );
  assert.deepEqual(await wordmarkLayers(), layeredWordmark);
  assert.equal(
    await wordmark.evaluate((element) => getComputedStyle(element, "::after").animationPlayState),
    "running",
  );
  const colourPhases = await wordmark.evaluate((element) => {
    const animation = document
      .getAnimations()
      .find((item) => item.animationName === "home-wordmark-chromatic");
    const phases = [0, 6000, 12000].map((time) => {
      animation.currentTime = time;
      return [getComputedStyle(element).opacity, getComputedStyle(element, "::after").opacity];
    });
    animation.currentTime = 0;
    return phases;
  });
  assert.deepEqual(colourPhases, [
    ["1", "0"],
    ["1", "1"],
    ["1", "0"],
  ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual((await wordmarkLayers()).animations, ["none", "none", "none"]);
  assert.equal(
    await wordmark.evaluate((element) => getComputedStyle(element, "::after").opacity),
    "0",
  );
  await page.emulateMedia({ forcedColors: "active" });
  assert.deepEqual(
    await wordmark.evaluate((element) => [
      getComputedStyle(element, "::before").display,
      getComputedStyle(element, "::after").display,
      getComputedStyle(element).textShadow,
    ]),
    ["none", "none", "none"],
  );
  await page.emulateMedia({ forcedColors: "none" });
  assert.equal(
    await wordmark.evaluate((element) => getComputedStyle(element, "::after").animationName),
    "none",
  );
  await page.clock.setFixedTime(new Date(target - 123 * 86400000 - 3600000));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-unit="days"] .festival-countdown-digits')?.textContent ===
      "123",
  );
  assert.equal(
    (await page.locator('[data-unit="days"] .festival-countdown-value').boundingBox()).width,
    daysWidth,
  );
  assert.equal(
    await digits.last().evaluate((element) => getComputedStyle(element).animationName),
    "none",
  );
  await page.clock.setFixedTime(new Date("2026-10-02T03:00:00+05:30"));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-unit="days"] .festival-countdown-digits')?.textContent === "77",
  );
  await page.evaluate(() => document.fonts.ready);
  await mkdir("output/playwright", { recursive: true });
  for (const [width, height] of [
    [1512, 857],
    [820, 1180],
    [713, 853],
    [689, 853],
    [390, 844],
    [375, 812],
    [320, 700],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator(".festival-countdown").scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const bounds = await page.locator(".festival-countdown-value").evaluateAll((elements) =>
      elements.map((element) => ({
        width: element.getBoundingClientRect().width,
        contentFits: element.scrollWidth <= element.clientWidth + 1,
      })),
    );
    assert.ok(bounds.every((item) => item.width >= 48 && item.contentFits));
    // The cast shadow intentionally extends outside the heading's own box.
    // Check actual letter bounds and page overflow, not decorative scrollWidth.
    assert.ok(
      await wordmark.evaluate((element) => {
        const letters = document.createRange();
        letters.selectNodeContents(element);
        const bounds = letters.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth + 1;
      }),
    );
    const surfaces = await page.locator(".festival-countdown-value").evaluateAll((elements) =>
      elements.map((element) => {
        const style = getComputedStyle(element);
        return [style.backgroundImage, style.boxShadow, style.borderTopWidth];
      }),
    );
    assert.ok(surfaces.every((surface) => surface.join() === "none,none,0px"));
    assert.deepEqual(errors, []);
    await page
      .locator(".festival-countdown")
      .screenshot({ path: `output/playwright/countdown-${width}.png` });
    if (width === 1512) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: "output/playwright/countdown-desktop.png" });
      await page.screenshot({ path: "output/playwright/wordmark-dimensional-desktop.png" });
    }
    if (width === 689 || width === 390) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `output/playwright/wordmark-dimensional-${width}.png` });
    }
    console.log(
      `PASS ${width}×${height}: editorial countdown and wordmark fit, no glass boxes or browser errors`,
    );
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const width of [1512, 390]) {
    await page.setViewportSize({ width, height: 857 });
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const [phase, time] of [
      ["silver", 0],
      ["crimson", 6000],
    ]) {
      await wordmark.evaluate((element, time) => {
        const animation = element
          .getAnimations({ subtree: true })
          .find((item) => item.animationName === "home-wordmark-chromatic");
        animation.pause();
        animation.currentTime = time;
      }, time);
      await page.screenshot({ path: `output/playwright/wordmark-cycle-${phase}-${width}.png` });
    }
  }
  await page.clock.setFixedTime(new Date(target));
  await page.getByText("This edition has concluded", { exact: true }).waitFor();
  assert.equal(await digits.count(), 0);
  console.log(
    "PASS timing, rollover, three-digit stability, colour cycle phases, pause, reduced motion, forced colours and expiry",
  );
} finally {
  await browser.close();
}
