import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

// Presentation-only, local-only. Never signs in or submits customer data.
// OPENING_BASE_URL=http://127.0.0.1:8083 node scripts/opening-browser.mjs
// Set OPENING_MODE=build for a local production preview (DEV replay is denied).
const base = new URL(process.env.OPENING_BASE_URL || "http://127.0.0.1:8083");
assert.ok(
  ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) &&
    ["http:", "https:"].includes(base.protocol),
  "Opening checks must run locally, never against a published site.",
);
const built = process.env.OPENING_MODE === "build";
const group = process.argv.find((argument) => argument.startsWith("--group="))?.split("=")[1];
assert.ok(!group || ["presentation", "safety"].includes(group), "Unknown opening check group");
const output = process.env.OPENING_OUTPUT_DIR
  ? path.resolve(process.env.OPENING_OUTPUT_DIR)
  : await fs.mkdtemp(path.join(os.tmpdir(), "cerebrexia-opening-"));
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.OPENING_CHROME_PATH ||
    (process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : undefined),
});
const results = [];
const selector = ".awakening-entrance";
const url = (route = "/") => new URL(route, base).href;
const sceneModule = (value) => {
  const pathname = new URL(value).pathname;
  return pathname.includes("opening-scene") && /\.(?:m?js|ts)$/.test(pathname);
};
const effectModule = (value) =>
  sceneModule(value) || /\/(?:[^/]*[-_])?three[^/]*\.m?js$/.test(new URL(value).pathname);

async function record(name, options, run) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...options,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const evidence = await run(page);
    assert.deepEqual(errors, [], "Unexpected browser runtime error");
    results.push({ name, status: "passed", evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: "failed", error: error.message, pageErrors: errors });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await context.close();
    await fs.writeFile(path.join(output, "opening-results.json"), JSON.stringify(results, null, 2));
  }
}

async function enter(page, route = "/") {
  await page.addInitScript(() => {
    window.__openingEvidence = { frames: [], started: 0, ended: 0 };
    const watch = new MutationObserver(() => {
      const dialog = document.querySelector(".awakening-entrance[open]");
      if (!dialog || window.__openingEvidence.started) return;
      watch.disconnect();
      const evidence = window.__openingEvidence;
      evidence.started = performance.now();
      const sample = () => {
        if (!dialog.isConnected) {
          evidence.ended = performance.now();
          return;
        }
        evidence.frames.push({
          at: performance.now() - evidence.started,
          progress: Number(
            dialog.querySelector('[role="progressbar"]').getAttribute("aria-valuenow"),
          ),
          portrait: Number(
            getComputedStyle(dialog.querySelector(".awakening-entrance-portrait")).opacity,
          ),
          rays: Number(getComputedStyle(dialog.querySelector(".awakening-entrance-rays")).opacity),
          copy: Number(getComputedStyle(dialog.querySelector(".awakening-entrance-copy")).opacity),
        });
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    watch.observe(document, { subtree: true, attributes: true, childList: true });
  });
  const response = await page.goto(url(route), { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await page.locator(`${selector}[open]`).waitFor();
  assert.ok(await page.locator(selector).evaluate((dialog) => dialog.matches(":modal")));
  assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden");
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
    "Skip opening animation",
  );
}

async function unlocked(page) {
  await page.locator(selector).waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.body.style.overflow), "");
  assert.equal(await page.locator("dialog:modal").count(), 0);
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  assert.ok(await page.evaluate(() => scrollY > 0), "Page remains scroll-locked");
}

try {
  if (group !== "safety") {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [820, 1000],
      [1440, 900],
      [667, 375],
      [568, 320],
    ]) {
      await record(
        `opening viewport ${width}x${height}`,
        { viewport: { width, height } },
        async (page) => {
          const failed = [];
          page.on("response", (response) => {
            if (response.status() >= 400)
              failed.push({ url: response.url(), status: response.status() });
          });
          await enter(page);
          await page.locator(`${selector}[data-playing="true"]`).waitFor();
          await page.waitForFunction(
            () =>
              Number(
                document
                  .querySelector('.awakening-entrance [role="progressbar"]')
                  ?.getAttribute("aria-valuenow"),
              ) >= 12,
          );
          if (width === 320)
            await page.screenshot({ path: path.join(output, "320-early-reveal.png") });
          await page.waitForFunction(
            () =>
              Number(
                document
                  .querySelector('.awakening-entrance [role="progressbar"]')
                  ?.getAttribute("aria-valuenow"),
              ) >= 60,
          );
          const boxes = await page.evaluate(() =>
            [
              ".awakening-entrance-portrait",
              ".awakening-entrance-copy",
              ".awakening-entrance-controls button",
            ].map((item) => {
              const rect = document.querySelector(item).getBoundingClientRect();
              return {
                item,
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                height: rect.height,
              };
            }),
          );
          for (const box of boxes) {
            assert.ok(
              box.left >= -1 && box.top >= -1 && box.right <= width + 1 && box.bottom <= height + 1,
              `Clipped opening content: ${JSON.stringify(box)}`,
            );
          }
          const portrait = boxes[0];
          assert.ok(Math.abs((portrait.left + portrait.right) / 2 - width / 2) <= 1);
          assert.ok(Math.abs((portrait.top + portrait.bottom) / 2 - height / 2) <= 1);
          assert.ok(boxes[1].bottom + 6 <= boxes[2].top, "Opening text overlaps Skip");
          assert.equal(await page.getByText("A glimpse awaits", { exact: true }).count(), 1);
          assert.equal(await page.getByText("Enter the World of", { exact: true }).count(), 0);
          assert.ok(boxes.at(-1).height >= 44, "Skip must retain a 44px touch target");
          const label = await page
            .getByText("A glimpse awaits", { exact: true })
            .evaluate((node) => ({
              height: node.getBoundingClientRect().height,
              lineHeight: parseFloat(getComputedStyle(node).lineHeight),
            }));
          assert.ok(label.height <= label.lineHeight + 1, "Opening caption wraps awkwardly");
          await page.screenshot({ path: path.join(output, `${width}x${height}.png`) });
          await unlocked(page);
          const timing = await page.evaluate(() => window.__openingEvidence);
          const early = timing.frames.filter((frame) => frame.progress < 40);
          assert.ok(
            early.some((frame) => frame.progress <= 10 && frame.portrait > 0.01),
            "Avatar waited for progress",
          );
          assert.ok(
            early.some((frame) => frame.rays > 0.05),
            "No rays before 40%",
          );
          assert.ok(
            timing.frames.some((frame) => frame.progress < 50 && frame.copy > 0.05),
            "Brand still appears late",
          );
          assert.ok(
            timing.frames.every(
              (frame, index, frames) => !index || frame.progress >= frames[index - 1].progress,
            ),
          );
          assert.ok(timing.frames.at(-1).progress >= 95, "Progress did not approach completion");
          assert.ok(
            timing.ended - timing.started <= 4400,
            `Intro took ${timing.ended - timing.started}ms`,
          );
          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          );
          assert.deepEqual(failed, []);
          return {
            boxes,
            durationMs: timing.ended - timing.started,
            earlyMotion: true,
            scrollUnlocked: true,
          };
        },
      );
    }

    await record("delayed effect does not delay progress or early motion", {}, async (page) => {
      await page.route(
        (value) => sceneModule(value.href),
        async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 6500));
          await route.continue().catch(() => {});
        },
      );
      await enter(page);
      await page.waitForTimeout(700);
      const early = await page.evaluate(() => ({
        progress: Number(
          document
            .querySelector('.awakening-entrance [role="progressbar"]')
            .getAttribute("aria-valuenow"),
        ),
        portrait: Number(
          getComputedStyle(document.querySelector(".awakening-entrance-portrait")).opacity,
        ),
        rays: Number(getComputedStyle(document.querySelector(".awakening-entrance-rays")).opacity),
      }));
      assert.ok(early.progress >= 10 && early.progress < 40);
      assert.ok(early.portrait > 0.4 && early.rays > 0.1);
      await unlocked(page);
      const timing = await page.evaluate(() => window.__openingEvidence);
      assert.ok(timing.ended - timing.started <= 4400);
      await page.waitForTimeout(2700);
      assert.equal(await page.locator(selector).count(), 0, "Late effect reopened the intro");
      return { early, durationMs: timing.ended - timing.started, lateEffectIgnored: true };
    });
  }

  if (group !== "presentation") {
    await record("Skip, Escape, native focus exclusion and once per session", {}, async (page) => {
      await enter(page);
      const dialogTree = await page.locator(selector).ariaSnapshot();
      assert.match(dialogTree, /dialog "CEREBREXIA"/);
      const excluded = await page.evaluate(() => {
        document.querySelector('a[href="/events"]').focus();
        return document.activeElement?.getAttribute("aria-label") === "Skip opening animation";
      });
      assert.ok(excluded, "An underlying link stole modal focus");
      await page.keyboard.press("Tab");
      assert.ok(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            document.querySelector(".awakening-entrance").contains(document.activeElement),
        ),
      );
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await page.getByRole("button", { name: "Skip opening animation", exact: true }).click();
      await unlocked(page);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.getByRole("link", { name: "Explore Events", exact: true }).click();
      await page.waitForURL(url("/events"));
      // The site's header intentionally hides while scrolling down. Return to
      // the top before using its brand link, as the existing readiness suite does.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForFunction(
        () =>
          document.querySelector(".site-header")?.getAttribute("data-scroll-hidden") === "false",
      );
      await page.getByRole("link", { name: "Go to CEREBREXIA home", exact: true }).click();
      await page.waitForURL(url());
      await page.waitForTimeout(700);
      assert.equal(await page.locator(selector).count(), 0, "Return-home repeated the opening");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(700);
      assert.equal(await page.locator(selector).count(), 0, "Refresh repeated the opening");
      await page.goto(url("/?entrance=preview"), { waitUntil: "domcontentloaded" });
      if (built) {
        await page.waitForTimeout(700);
        assert.equal(await page.locator(selector).count(), 0, "Production activated DEV replay");
      } else {
        await page.locator(`${selector}[open]`).waitFor();
        await page.keyboard.press("Escape");
        await unlocked(page);
      }
      return {
        dialogTree,
        underlyingFocusExcluded: true,
        returnHomeAndRefreshSkipped: true,
        productionReplayBlocked: built,
      };
    });

    for (const [name, route, options] of [
      ["reduced motion", "/", { reducedMotion: "reduce" }],
      ["hash deep link", "/#pillars", {}],
    ]) {
      await record(`${name} skips opening and its effect download`, options, async (page) => {
        const effects = [];
        page.on("request", (request) => {
          // The preserved homepage's 3D eyes may load on a hash visit; only
          // reduced motion must avoid every Three effect, not just the intro.
          if ((name === "reduced motion" ? effectModule : sceneModule)(request.url()))
            effects.push(request.url());
        });
        await page.goto(url(route), { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1800);
        assert.equal(await page.locator(selector).count(), 0);
        assert.deepEqual(effects, []);
        await unlocked(page);
        return { openingSkipped: true, effectRequests: effects };
      });
    }

    await record("blocked opening chunk fails open", {}, async (page) => {
      const attempted = page.waitForRequest((request) => sceneModule(request.url()), {
        timeout: 6000,
      });
      await page.route(
        (value) => sceneModule(value.href),
        (route) => route.abort(),
      );
      const [, request] = await Promise.all([
        page.goto(url(), { waitUntil: "domcontentloaded" }),
        attempted,
      ]);
      await unlocked(page);
      assert.ok(await page.locator("h1").isVisible());
      return { blockedChunk: request.url(), contentAvailable: true, scrollUnlocked: true };
    });

    await record("blocked avatar cannot hold visitors in the opening", {}, async (page) => {
      await page.route(/cerebrexia-avatar.*\.(?:png|webp)/, (route) =>
        route.request().resourceType() === "image" ? route.abort() : route.continue(),
      );
      const start = Date.now();
      await enter(page);
      await unlocked(page);
      assert.ok(Date.now() - start < 6000);
      return { contentAvailable: true, scrollUnlocked: true };
    });
  }
} finally {
  await browser.close();
}
console.log(
  `${results.filter((item) => item.status === "passed").length}/${results.length} local opening checks passed. Evidence: ${output}`,
);
if (!process.exitCode) console.log(`Opening ${group || "all"} verified`);
