import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

// Local-only, anonymous UI checks. No form submission, login or provider calls.
const base = new URL(process.env.STORM_BASE_URL || "http://127.0.0.1:8083");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
await fs.mkdir("output/playwright", { recursive: true });
const output = await fs.mkdtemp(path.resolve("output/playwright/registration-storm-"));
const results = [];
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : undefined,
});
const selector = ".bat-welcome";

async function run(name, options, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(12_000);
  await page.addInitScript(() => {
    sessionStorage.setItem("cerebrexia:entrance-seen", "1");
    window.__storm = { started: 0, ended: 0, samples: [], paints: 0 };
    const clearRect = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest(".bat-welcome-weather")) window.__storm.paints++;
      return clearRect.apply(this, args);
    };
    const observer = new MutationObserver(() => {
      const dialog = document.querySelector(".bat-welcome[open]");
      if (!dialog || window.__storm.started) return;
      observer.disconnect();
      const evidence = window.__storm;
      evidence.started = performance.now();
      function sample() {
        if (!dialog.isConnected || !dialog.open) {
          evidence.ended = performance.now();
          return;
        }
        const strokes = [...dialog.querySelectorAll(".bat-welcome-ink-stroke")];
        evidence.samples.push({
          at: performance.now() - evidence.started,
          opacity: Number(getComputedStyle(dialog).opacity),
          visibleBats: [...dialog.querySelectorAll(".bat-welcome-bat")].filter(
            (node) => Number(getComputedStyle(node).opacity) > 0.05,
          ).length,
          completeStrokes: strokes.filter(
            (node) =>
              Number(getComputedStyle(node).opacity) > 0.95 &&
              parseFloat(getComputedStyle(node).strokeDashoffset) < 0.01,
          ).length,
          welcome: Number(
            getComputedStyle(dialog.querySelector("#bat-welcome-description")).opacity,
          ),
          reflection: Number(
            getComputedStyle(dialog.querySelector(".bat-welcome-reflection")).opacity,
          ),
        });
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
  });
  try {
    const evidence = await check(page);
    assert.deepEqual(errors, [], "Browser runtime errors");
    results.push({ name, status: "passed", ...evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    process.exitCode = 1;
    results.push({
      name,
      status: "failed",
      error: error.message,
      errors,
      timing: await page.evaluate(() => window.__storm).catch(() => null),
    });
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    await context.close();
  }
}

async function enter(page, route = "/register?entrance=preview") {
  const response = await page.goto(new URL(route, base).href, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await page.locator(`${selector}[open]`).waitFor();
  assert.ok(await page.locator(selector).evaluate((node) => node.matches(":modal")));
  assert.equal(await page.evaluate(() => document.activeElement?.textContent.trim()), "Skip intro");
}

async function at(page, elapsed) {
  await page.waitForFunction(
    (milliseconds) => performance.now() - window.__storm.started >= milliseconds,
    elapsed,
  );
}

async function unlocked(page) {
  await page.locator(selector).waitFor({ state: "detached" });
  assert.equal(await page.locator("dialog:modal").count(), 0);
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).overflow), "hidden");
  await page.waitForTimeout(150);
  const before = await page.evaluate(() => window.__storm.paints);
  await page.waitForTimeout(250);
  assert.equal(
    await page.evaluate(() => window.__storm.paints),
    before,
    "Weather kept painting after exit",
  );
  assert.ok(
    await page.getByRole("heading", { name: "Build your experience.", exact: true }).isVisible(),
  );
}

try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [820, 1000],
    [1440, 900],
    [844, 390],
    [568, 320],
  ]) {
    await run(`staged storm ${width}x${height}`, { viewport: { width, height } }, async (page) => {
      await enter(page);
      await at(page, 1_000);
      const count = width < 768 ? 10 : 16;
      assert.equal(await page.locator(".bat-welcome-bat").count(), count);
      assert.equal(
        await page.locator(`${selector} img`).count(),
        1,
        "Only the small bat emblem, no avatar",
      );
      assert.equal(
        await page.locator(".bat-welcome-wordmark text").count(),
        0,
        "Handwriting must not switch to typed glyphs",
      );
      const flights = await page.locator(".bat-welcome-bat").evaluateAll((nodes) =>
        nodes.map((node) => {
          const style = getComputedStyle(node);
          return {
            delay: parseFloat(style.animationDelay),
            iterations: style.animationIterationCount,
            path: style.offsetPath,
          };
        }),
      );
      assert.ok(
        flights.every(
          (flight) =>
            flight.delay >= 0.7 && flight.iterations === "1" && flight.path.startsWith("path("),
        ),
      );
      await at(page, 2_250);
      if (width === 390 || width === 1440)
        await page.screenshot({ path: path.join(output, `${width}x${height}-writing.png`) });
      await at(page, 4_900);
      const boxes = await page.locator(selector).evaluate((dialog) =>
        [".bat-welcome-center", ".bat-welcome-brand", ".bat-welcome-date", ".bat-welcome-skip"].map(
          (selector) => {
            const node = dialog.querySelector(selector);
            const box = node.getBoundingClientRect();
            return {
              selector,
              x: box.x,
              y: box.y,
              right: box.right,
              bottom: box.bottom,
              height: box.height,
              opacity: Number(getComputedStyle(node).opacity),
            };
          },
        ),
      );
      for (const box of boxes)
        assert.ok(
          box.x >= -1 && box.y >= -1 && box.right <= width + 1 && box.bottom <= height + 1,
          `Clipped content ${JSON.stringify(box)}`,
        );
      assert.ok(boxes[2].bottom + 2 <= boxes[3].y, "Date overlaps Skip");
      assert.ok(boxes[3].height >= 44);
      assert.ok(boxes[2].opacity > 0.9);
      const strokes = await page.locator(".bat-welcome-ink-stroke").evaluateAll((nodes) =>
        nodes.map((node) => ({
          opacity: Number(getComputedStyle(node).opacity),
          offset: parseFloat(getComputedStyle(node).strokeDashoffset),
          subpaths: node.getAttribute("d").match(/M/g)?.length,
        })),
      );
      assert.ok(
        strokes.length > 10 &&
          strokes.every(
            (stroke) => stroke.opacity > 0.95 && stroke.offset < 0.01 && stroke.subpaths === 1,
          ),
      );
      await page.screenshot({ path: path.join(output, `${width}x${height}-final.png`) });
      await at(page, 5_650);
      if (width === 390 || width === 1440)
        await page.screenshot({ path: path.join(output, `${width}x${height}-handoff.png`) });
      await unlocked(page);
      const timing = await page.evaluate(() => window.__storm);
      assert.ok(timing.ended - timing.started > 5_700 && timing.ended - timing.started < 6_650);
      assert.ok(
        timing.samples
          .filter((sample) => sample.at < 650)
          .every((sample) => sample.visibleBats === 0),
      );
      assert.ok(
        timing.samples.some(
          (sample) => sample.at > 1_400 && sample.at < 3_400 && sample.visibleBats >= 5,
        ),
      );
      assert.ok(
        timing.samples
          .filter((sample) => sample.at > 5_300)
          .every((sample) => sample.visibleBats === 0),
      );
      assert.ok(
        timing.samples.some(
          (sample) => sample.completeStrokes > 0 && sample.completeStrokes < strokes.length,
        ),
      );
      assert.ok(
        timing.samples
          .filter((sample) => sample.at > 4_100)
          .every((sample) => sample.completeStrokes === strokes.length),
      );
      assert.ok(
        timing.samples.some(
          (sample) => sample.at > 4_500 && sample.reflection > 0.1 && sample.welcome > 0.9,
        ),
      );
      assert.ok(
        timing.samples.some(
          (sample) => sample.at > 5_450 && sample.opacity > 0.1 && sample.opacity < 0.9,
        ),
      );
      const gaps = timing.samples
        .slice(1)
        .map((sample, index) => sample.at - timing.samples[index].at)
        .sort((a, b) => a - b);
      assert.ok(Math.max(...gaps) < 450, `Scene stalled for ${Math.max(...gaps)}ms`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      return {
        durationMs: timing.ended - timing.started,
        p95FrameGapMs: gaps[Math.floor(gaps.length * 0.95)],
        maxFrameGapMs: Math.max(...gaps),
        boxes,
      };
    });
  }

  for (const method of ["Skip", "Escape"])
    await run(`${method} releases the page`, {}, async (page) => {
      await enter(page);
      if (method === "Skip")
        await page.getByRole("button", { name: "Skip intro", exact: true }).click();
      else await page.keyboard.press("Escape");
      await unlocked(page);
      return { unlocked: true };
    });

  await run("direct visits and refreshes stay immediate", {}, async (page) => {
    await page.goto(new URL("/register", base).href, { waitUntil: "domcontentloaded" });
    await unlocked(page);
    assert.equal((await page.evaluate(() => window.__storm)).started, 0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await unlocked(page);
    assert.equal((await page.evaluate(() => window.__storm)).started, 0);
    return { noUnsolicitedReplay: true };
  });

  await run("a real registration link triggers the scene once", {}, async (page) => {
    await page.goto(new URL("/", base).href, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelector("#hero")?.dataset.openingPhase === "ready",
    );
    await page.locator('.royal-hero-copy a[href="/register"]').click();
    await page.locator(`${selector}[open]`).waitFor();
    await page.keyboard.press("Escape");
    await unlocked(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await unlocked(page);
    assert.equal((await page.evaluate(() => window.__storm)).started, 0);
    return { clickedEntranceAvailable: true, noRefreshReplay: true };
  });

  await run(
    "reduced motion keeps registration immediately available",
    { reducedMotion: "reduce" },
    async (page) => {
      await page.goto(new URL("/register?entrance=preview", base).href, {
        waitUntil: "domcontentloaded",
      });
      await unlocked(page);
      assert.equal((await page.evaluate(() => window.__storm)).started, 0);
      return { immediate: true };
    },
  );

  for (const condition of ["hidden", "reduced", "resize"])
    await run(`${condition} change releases the scene`, {}, async (page) => {
      await enter(page);
      if (condition === "reduced") await page.emulateMedia({ reducedMotion: "reduce" });
      else if (condition === "resize") await page.setViewportSize({ width: 420, height: 820 });
      else
        await page.evaluate(() => {
          Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
          document.dispatchEvent(new Event("visibilitychange"));
        });
      await unlocked(page);
      return { unlocked: true };
    });

  await run("failed weather effects do not trap registration", {}, async (page) => {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (this.closest(".bat-welcome-weather")) return null;
        return getContext.call(this, kind, ...args);
      };
    });
    await enter(page);
    await unlocked(page);
    const timing = await page.evaluate(() => window.__storm);
    assert.ok(timing.ended - timing.started < 6_650);
    return { boundedExit: true };
  });

  await run("failed emblem image keeps the writing and exit available", {}, async (page) => {
    await page.route(/registration-bat-silhouette.*\.png/, (route) =>
      route.request().resourceType() === "image" ? route.abort() : route.continue(),
    );
    await enter(page);
    await page.getByRole("button", { name: "Skip intro", exact: true }).click();
    await unlocked(page);
    return { exitAvailable: true };
  });
} finally {
  await fs.writeFile(path.join(output, "results.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
console.log(
  `${results.filter((result) => result.status === "passed").length}/${results.length} passed. Evidence: ${output}`,
);
if (!process.exitCode) console.log("REGISTRATION STORM VERIFIED");
