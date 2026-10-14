import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

// Local-only presentation checks. No accounts, forms, database or deployment.
const base = new URL(process.env.OPENING_BASE_URL || "http://127.0.0.1:8083");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
const output = await fs.mkdtemp(path.join(os.tmpdir(), "cerebrexia-opening-continuity-"));
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : undefined,
});
const selector = ".awakening-entrance";
const results = [];

async function observe(page) {
  await page.addInitScript(() => {
    window.__opening = { started: 0, ended: 0, samples: [], avatarRequests: [] };
    const observer = new MutationObserver(() => {
      const dialog = document.querySelector(".awakening-entrance[open]");
      if (!dialog || window.__opening.started) return;
      observer.disconnect();
      const evidence = window.__opening;
      evidence.started = performance.now();
      function sample() {
        if (!dialog.isConnected) {
          evidence.ended = performance.now();
          return;
        }
        const hero = document.querySelector("#hero");
        const portrait = dialog.querySelector(".awakening-entrance-portrait");
        const fire = dialog.querySelector(".awakening-entrance-fire");
        evidence.samples.push({
          at: performance.now() - evidence.started,
          progress: Number(
            dialog.querySelector('[role="progressbar"]').getAttribute("aria-valuenow"),
          ),
          phase: hero.dataset.openingPhase,
          heroMotion: hero.dataset.motion,
          canvasCount: hero.querySelectorAll("canvas").length,
          opacity: Number(getComputedStyle(dialog).opacity),
          contentOpacity: Number(
            getComputedStyle(dialog.querySelector(".awakening-entrance-content")).opacity,
          ),
          portrait: Number(getComputedStyle(portrait).opacity),
          copy: Number(getComputedStyle(dialog.querySelector(".awakening-entrance-copy")).opacity),
          heroCopy: Number(getComputedStyle(hero.querySelector(".royal-hero-copy")).opacity),
          backdrop: getComputedStyle(dialog, "::backdrop").backgroundColor,
          fire: fire?.dataset.fire || "fallback",
          cloudTransform: getComputedStyle(dialog.querySelector(".awakening-entrance-room"))
            .transform,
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
}

async function run(name, options, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => requests.push(request.url()));
  page.setDefaultTimeout(12_000);
  try {
    await observe(page);
    const evidence = await check(page, requests);
    assert.deepEqual(errors, [], "Browser runtime errors");
    results.push({ name, status: "passed", ...evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    process.exitCode = 1;
    const timing = await page.evaluate(() => window.__opening).catch(() => null);
    results.push({ name, status: "failed", error: error.message, errors, timing });
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    await context.close();
  }
}

async function enter(page, route = "/?entrance=preview") {
  const response = await page.goto(new URL(route, base).href, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await page.locator(`${selector}[open]`).waitFor();
  assert.ok(await page.locator(selector).evaluate((node) => node.matches(":modal")));
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
    "Skip opening animation",
  );
}

async function unlocked(page) {
  await page.locator(selector).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.body.style.overflow), "");
  assert.equal(await page.locator("dialog:modal").count(), 0);
  await page.waitForFunction(
    () => document.querySelector("#hero").dataset.openingPhase === "ready",
  );
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  assert.ok(await page.evaluate(() => scrollY > 0));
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
    await run(
      `continuous opening ${width}x${height}`,
      { viewport: { width, height } },
      async (page, requests) => {
        await enter(page, "/");
        if (width === 390 || width === 1440) {
          await page.waitForFunction(
            () =>
              Number(
                document
                  .querySelector('.awakening-entrance [role="progressbar"]')
                  ?.getAttribute("aria-valuenow"),
              ) >= 25,
          );
          await page.screenshot({ path: path.join(output, `${width}x${height}-fire.png`) });
        }
        await page.waitForFunction(
          () =>
            Number(
              document
                .querySelector('.awakening-entrance [role="progressbar"]')
                ?.getAttribute("aria-valuenow"),
            ) >= 50,
        );
        const boxes = await page.locator(selector).evaluate((dialog) =>
          [
            ".awakening-entrance-portrait",
            ".awakening-entrance-copy",
            ".awakening-entrance-controls button",
          ].map((selector) => {
            const box = dialog.querySelector(selector).getBoundingClientRect();
            return {
              selector,
              x: box.x,
              y: box.y,
              right: box.right,
              bottom: box.bottom,
              height: box.height,
            };
          }),
        );
        for (const box of boxes)
          assert.ok(
            box.x >= -1 && box.y >= -1 && box.right <= width + 1 && box.bottom <= height + 1,
            `Clipped content ${JSON.stringify(box)}`,
          );
        assert.ok(boxes[1].bottom + 6 <= boxes[2].y, "Copy overlaps Skip");
        assert.ok(boxes[2].height >= 44);
        const fire = await page.locator(".awakening-entrance-fire").evaluate((node) => ({
          state: node.dataset.fire,
          pixels: node.width * node.height,
        }));
        assert.equal(fire.state, "native", "Expected the outward ember curtain");
        assert.ok(fire.pixels <= 652_000, "Fire drawing buffer is unbounded");
        assert.ok(
          !requests.some((url) =>
            /opening-scene\.(?:ts|js)|royal-avatar\.js|three.*\.js/.test(url),
          ),
          "Heavy renderer started during opening",
        );
        await page.screenshot({ path: path.join(output, `${width}x${height}-opening.png`) });
        await page.waitForFunction(
          () => document.querySelector(".awakening-entrance")?.dataset.leaving === "true",
        );
        await page.waitForTimeout(180);
        if (width === 390 || width === 1440)
          await page.screenshot({ path: path.join(output, `${width}x${height}-handoff.png`) });
        await unlocked(page);
        await page.waitForTimeout(350);
        const timing = await page.evaluate(() => window.__opening);
        assert.ok(timing.ended - timing.started < 3_800);
        assert.ok(
          timing.samples.some((frame) => frame.progress < 20 && frame.portrait > 0.01),
          "No early motion",
        );
        assert.ok(
          timing.samples.some((frame) => frame.progress < 40 && frame.copy > 0.01),
          "Brand appears late",
        );
        assert.ok(
          timing.samples.every(
            (frame, index, frames) => !index || frame.progress >= frames[index - 1].progress,
          ),
          "Progress moved backwards",
        );
        assert.ok(timing.samples.at(-1).progress >= 98);
        assert.ok(
          new Set(timing.samples.map((frame) => frame.cloudTransform)).size > 20,
          "Clouds do not move",
        );
        assert.ok(
          timing.samples
            .filter((frame) => frame.phase === "playing")
            .every((frame) => frame.heroMotion === "paused" && frame.canvasCount === 0),
        );
        assert.ok(
          timing.samples.some(
            (frame) =>
              frame.phase === "revealing" &&
              frame.opacity > 0.1 &&
              frame.opacity < 0.9 &&
              frame.heroCopy > 0.1,
          ),
          "No simultaneous crossfade",
        );
        assert.ok(
          timing.samples
            .filter((frame) => frame.phase === "revealing" && frame.heroCopy > 0.1)
            .every((frame) => frame.contentOpacity < 0.05),
          "Outgoing and incoming artwork overlap",
        );
        assert.ok(timing.samples.every((frame) => frame.backdrop === "rgba(0, 0, 0, 0)"));
        const gaps = timing.samples
          .slice(1)
          .map((frame, index) => frame.at - timing.samples[index].at)
          .sort((a, b) => a - b);
        const maxGap = Math.max(...gaps);
        assert.ok(maxGap < 450, `Opening stalled for ${maxGap}ms`);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await page.screenshot({ path: path.join(output, `${width}x${height}-home.png`) });
        assert.ok(await page.getByRole("heading", { name: "CEREBREXIA", exact: true }).isVisible());
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        );
        return {
          durationMs: timing.ended - timing.started,
          p95FrameGapMs: gaps[Math.floor(gaps.length * 0.95)],
          maxFrameGapMs: maxGap,
          fire,
          boxes,
        };
      },
    );
  }

  for (const method of ["Skip", "Escape"])
    await run(`${method} cancels opening`, {}, async (page) => {
      await enter(page);
      if (method === "Skip")
        await page.getByRole("button", { name: "Skip opening animation" }).click();
      else await page.keyboard.press("Escape");
      await unlocked(page);
      await page.waitForTimeout(400);
      assert.equal(await page.locator(selector).count(), 0);
      return { unlocked: true };
    });

  await run("unavailable fire uses the CSS fallback and preserves entry", {}, async (page) => {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (this.classList.contains("awakening-entrance-fire")) return null;
        return getContext.call(this, kind, ...args);
      };
    });
    await enter(page);
    await page.waitForTimeout(500);
    assert.equal(await page.locator(".awakening-entrance-fire").getAttribute("data-fire"), null);
    assert.equal(
      await page
        .locator(".awakening-entrance-ignition")
        .evaluate((node) => getComputedStyle(node).visibility),
      "visible",
    );
    await unlocked(page);
    return { fallbackAvailable: true };
  });

  await run("a lost fire context does not restart or block the opening", {}, async (page) => {
    await enter(page);
    await page.waitForTimeout(500);
    await page.locator(".awakening-entrance-fire").evaluate((node) => {
      node.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    assert.equal(
      await page.locator(".awakening-entrance-fire").getAttribute("data-fire"),
      "fallback",
    );
    await unlocked(page);
    const evidence = await page.evaluate(() => window.__opening);
    assert.ok(evidence.ended - evidence.started < 3_800);
    return { boundedExit: true };
  });

  await run(
    "reduced motion skips all opening and avatar rendering",
    { reducedMotion: "reduce" },
    async (page, requests) => {
      await page.goto(new URL("/", base).href, { waitUntil: "domcontentloaded" });
      await unlocked(page);
      await page.waitForTimeout(900);
      assert.ok(!requests.some((url) => /opening-scene\.(?:ts|js)|royal-avatar\.js/.test(url)));
      assert.equal(await page.locator("#hero canvas").count(), 0);
      return { staticArtAvailable: true };
    },
  );

  await run("repeat visit and anchor do not replay intro", {}, async (page) => {
    await enter(page, "/");
    await page.keyboard.press("Escape");
    await unlocked(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await unlocked(page);
    await page.goto(new URL("/#pillars", base).href, { waitUntil: "domcontentloaded" });
    await unlocked(page);
    return { noReplay: true };
  });

  for (const fail of [false, true])
    await run(`${fail ? "failed" : "delayed"} images do not block opening`, {}, async (page) => {
      await page.route(/cerebrexia-avatar-(?:royal|eyes-closed).*\.png/, async (route) => {
        if (route.request().resourceType() !== "image") return route.continue();
        if (fail) return route.abort();
        await new Promise((resolve) => setTimeout(resolve, 4_500));
        await route.continue().catch(() => {});
      });
      await enter(page);
      await unlocked(page);
      const evidence = await page.evaluate(() => window.__opening);
      assert.ok(evidence.ended - evidence.started < 3_800);
      assert.ok(await page.getByRole("heading", { name: "CEREBREXIA", exact: true }).isVisible());
      return { durationMs: evidence.ended - evidence.started, homepageAccessible: true };
    });

  await run("unavailable interactive avatar keeps the poster and links", {}, async (page) => {
    await page.route(/\/royal-avatar\/royal-avatar\.js/, (route) => route.abort());
    await enter(page);
    await unlocked(page);
    await page.waitForTimeout(800);
    assert.ok(await page.locator(".hero-avatar-frame").isVisible());
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.getByRole("link", { name: "Explore Events", exact: true }).click();
    await page.waitForURL(new URL("/events", base).href);
    return { posterFallback: true, navigationAvailable: true };
  });

  await run("motion preference changed during intro releases entry", {}, async (page) => {
    await enter(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await unlocked(page);
    return { unlocked: true };
  });

  await run(
    "a hidden tab cancels the opening rather than resuming a stale frame",
    {},
    async (page) => {
      await enter(page);
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await unlocked(page);
      assert.equal(await page.locator(selector).count(), 0);
      return { unlocked: true };
    },
  );

  await run(
    "progress remains bounded when native meter animation is unavailable",
    {},
    async (page) => {
      await page.addInitScript(() => {
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          if (this.parentElement?.classList.contains("awakening-entrance-meter")) return undefined;
          return animate.apply(this, args);
        };
      });
      await enter(page);
      await page.waitForFunction(
        () =>
          Number(
            document
              .querySelector('.awakening-entrance [role="progressbar"]')
              ?.getAttribute("aria-valuenow"),
          ) > 20,
      );
      const scale = await page
        .locator(".awakening-entrance-meter > span")
        .evaluate((node) => getComputedStyle(node).transform);
      assert.notEqual(scale, "matrix(0, 0, 0, 1, 0, 0)");
      await unlocked(page);
      return { fallbackProgress: true };
    },
  );
} finally {
  await fs.writeFile(path.join(output, "results.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
console.log(
  `${results.filter((result) => result.status === "passed").length}/${results.length} passed. Evidence: ${output}`,
);
if (!process.exitCode) console.log("OPENING CONTINUITY VERIFIED");
