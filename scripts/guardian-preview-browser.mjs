import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Visual-only, local-only: no authentication, registration, payments or email submissions.
const base = "http://127.0.0.1:8083";
const output = new URL("../artifacts/royal-guardian-preview/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
async function check(name, run) {
  try {
    const evidence = await run();
    results.push({ name, passed: true, evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, passed: false, error: error.message });
    throw error;
  }
}
const motionState = (page, active) =>
  page.waitForFunction(
    (value) => document.querySelector("#hero")?.dataset.guardianMotion === value,
    active ? "active" : "paused",
  );

async function makeContext(options = {}) {
  const context = await browser.newContext(options);
  await context.addInitScript(() => {
    sessionStorage.setItem("cerebrexia:entrance-seen", "1");
    sessionStorage.setItem("cerebrexia:opening-google-prompt-dismissed", "1");
  });
  return context;
}
try {
  for (const width of [320, 390, 820, 1440, 1920]) {
    const context = await makeContext({
      viewport: { width, height: width < 500 ? 844 : 1000 },
      deviceScaleFactor: width < 500 ? 3 : 1,
      isMobile: width < 500,
      hasTouch: width < 1024,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await motionState(page, true);
    await check(`royal hero layout and static artwork ${width}px`, async () => {
      await page.waitForFunction(() =>
        Boolean(document.querySelector(".hero-emblem-poster")?.naturalWidth),
      );
      const evidence = await page.evaluate(() => {
        const hero = document.querySelector("#hero");
        const stage = document.querySelector(".hero-emblem-stage").getBoundingClientRect();
        const date = document.querySelector(".guardian-dateline").getBoundingClientRect();
        const title = document.querySelector(".hero-guardian-heading").getBoundingClientRect();
        const image = document.querySelector(".guardian-environment-image");
        const poster = document.querySelector(".hero-emblem-poster");
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          stageFits:
            stage.left >= 0 &&
            stage.right <= innerWidth &&
            Math.abs(stage.height - stage.width) < 1,
          titlePositioned:
            innerWidth < 768 ? title.top >= stage.bottom - 24 : title.right < stage.left + 32,
          dateAboveStage: date.bottom <= stage.top,
          oldRings: hero.querySelectorAll(".hero-gothic-frame, .hero-gothic-halo").length,
          imageLoaded: image.complete && image.naturalWidth > 0,
          posterLoaded: poster.complete && poster.naturalWidth > 0,
          posterIsRoyal: poster.currentSrc.includes("cerebrexia-avatar-royal"),
          oldVideoCount: hero.querySelectorAll(".hero-emblem-video").length,
          bats: hero.querySelectorAll(".guardian-bat").length,
          overlayPassesClicks: [
            ...hero.querySelectorAll(".guardian-flock, .guardian-environment"),
          ].every((element) => getComputedStyle(element).pointerEvents === "none"),
        };
      });
      assert.ok(evidence.overflow <= 1);
      assert.ok(evidence.stageFits && evidence.titlePositioned && evidence.dateAboveStage);
      assert.equal(evidence.oldRings, 0);
      assert.ok(
        evidence.imageLoaded &&
          evidence.posterLoaded &&
          evidence.posterIsRoyal &&
          evidence.overlayPassesClicks,
      );
      assert.equal(evidence.oldVideoCount, 0);
      assert.equal(evidence.bats, width < 768 ? 5 : 8);
      assert.deepEqual(errors, []);
      return evidence;
    });
    // Capture a repeatable point in the real Web Animations flight, not a CSS mockup.
    await page.evaluate(() => {
      document.querySelectorAll(".guardian-bat").forEach((node) => {
        for (const animation of node.getAnimations()) {
          animation.currentTime = 2850;
          animation.pause();
        }
      });
    });
    await page.screenshot({ path: fileURLToPath(new URL(`hero-${width}.png`, output)) });
    await check(`offscreen pause and return ${width}px`, async () => {
      await page.evaluate(() => scrollTo(0, 1800));
      await motionState(page, false);
      const paused = await page.evaluate(() => ({
        flights: [...document.querySelectorAll(".guardian-bat")].flatMap((node) =>
          node.getAnimations(),
        ).length,
        portraitDrift: getComputedStyle(document.querySelector(".royal-avatar-float"))
          .animationPlayState,
      }));
      assert.deepEqual(paused, { flights: 0, portraitDrift: "paused" });
      await page.evaluate(() => scrollTo(0, 0));
      await motionState(page, true);
      return paused;
    });
    if (width === 390) {
      await check("mobile menu pauses bats and resumes on close", async () => {
        await page.getByRole("button", { name: "Toggle menu" }).click();
        await motionState(page, false);
        await page.getByRole("button", { name: "Toggle menu" }).click();
        await motionState(page, true);
        return "Menu remains usable; no decorative layer intercepts it";
      });
      await check("existing hero event/registration links navigate", async () => {
        await page
          .locator("#hero")
          .getByRole("link", { name: /^Explore events$/i })
          .click();
        await page.waitForURL(`${base}/events`);
        await page.locator(".guardian-scene").waitFor({ state: "detached" });
        assert.equal(await page.locator(".guardian-scene").count(), 0);
        assert.ok(await page.locator("h1").isVisible());
        await page.getByRole("link", { name: "Go to CEREBREXIA home" }).click();
        await page.waitForURL(`${base}/`);
        await page.locator("#hero .hero-primary-cta").click();
        await page.waitForURL(`${base}/register`);
        await page.locator(".guardian-scene").waitFor({ state: "detached" });
        assert.equal(await page.locator(".guardian-scene").count(), 0);
        return "Events and Register routes load; no backend submission made";
      });
    }
    await context.close();
  }
  for (const mode of ["reduced-motion"]) {
    const context = await makeContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: mode === "reduced-motion" ? "reduce" : "no-preference",
    });
    const page = await context.newPage();
    await page.goto(base);
    await page.waitForFunction(() => document.querySelector(".hero-emblem-poster")?.complete);
    await check(mode, async () => {
      await motionState(page, false);
      const evidence = await page.evaluate(() => ({
        poster: getComputedStyle(document.querySelector(".hero-emblem-poster")).opacity,
        flock: getComputedStyle(document.querySelector(".guardian-flock")).display,
        animated: document.querySelector(".hero-guardian-art").getAnimations().length,
      }));
      assert.equal(evidence.poster, "1");
      assert.equal(evidence.flock, "none");
      assert.equal(evidence.animated, 0);
      await page.screenshot({ path: fileURLToPath(new URL(`${mode}.png`, output)) });
      return evidence;
    });
    await context.close();
  }
} finally {
  await writeFile(new URL("results.json", output), JSON.stringify(results, null, 2));
  await browser.close();
}
