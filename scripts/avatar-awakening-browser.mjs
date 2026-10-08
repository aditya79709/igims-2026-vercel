import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

// Local visual checks only: never submit attendee, auth or payment data.
const output = "output/playwright/avatar-awakening-v2-trim-start-0.3s";
const base = process.env.AVATAR_PREVIEW_URL || "http://127.0.0.1:8083";
const speed = 1.75;
const eyeOpening = 2500;
const introOffset = eyeOpening - 3500 / speed;
const trimStart = 300;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.02);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
try {
  for (const [width, height] of [
    [320, 844],
    [390, 844],
    [844, 390],
    [820, 1180],
    [1440, 1000],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: width < 500 ? 2 : 1,
    });
    await context.addInitScript(() => sessionStorage.setItem("cerebrexia:entrance-seen", "1"));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator(".hero-emblem-stage").scrollIntoViewIfNeeded();
    await page.waitForSelector('.awakening-avatar[data-ready="true"]');
    await page.waitForSelector('.awakening-eye-depth[data-depth="mesh"]', { state: "attached" });
    await page.waitForFunction(() => document.querySelector("#hero").dataset.awakened === "true");
    await page.waitForFunction(
      () => document.querySelector("#hero").dataset.guardianMotion === "active",
    );
    const evidence = await page.evaluate(() => {
      const hero = document.querySelector("#hero");
      const stage = hero.querySelector(".hero-emblem-stage").getBoundingClientRect();
      const poster = hero.querySelector(".hero-avatar-open");
      const hair = hero.querySelector(".awakening-strand");
      return {
        width: innerWidth,
        overflow: document.documentElement.scrollWidth - innerWidth,
        centered: Math.abs(stage.left + stage.width / 2 - innerWidth / 2) < 2,
        fits: stage.left >= 0 && stage.right <= innerWidth,
        duration: hair.getAnimations()[0]?.effect.getTiming().duration,
        hairDelay: hair.getAnimations()[0]?.effect.getTiming().delay,
        singleShot: hair.getAnimations()[0]?.effect.getTiming().iterations === 1,
        eyeClock: hero.querySelector(".hero-avatar-closed").getAnimations()[0]?.effect.getTiming(),
        depthClock: hero
          .querySelector(".awakening-eye-depth")
          .getAnimations()[0]
          ?.effect.getTiming(),
        crownClock: hero.querySelector(".awakening-crown").getAnimations()[0]?.effect.getTiming(),
        meshCount: Number(hero.querySelector(".awakening-eye-depth").dataset.meshCount),
        triangles: Number(hero.querySelector(".awakening-eye-depth").dataset.triangles),
        necklaceEndTimes: [...hero.querySelectorAll(".awakening-bead")].map((node) => {
          const timing = node.getAnimations()[0].effect.getTiming();
          return timing.duration + timing.delay;
        }),
        strands: hero.querySelectorAll(".awakening-strand").length,
        curlMasks: hero.querySelectorAll('.awakening-art mask[id*="-strand-"]').length,
        curvedMasks: [...hero.querySelectorAll('.awakening-art mask[id*="-strand-"]')].every(
          (mask) => mask.querySelector("path") && !mask.querySelector("rect"),
        ),
        beads: hero.querySelectorAll(".awakening-bead").length,
        noWholeHairLayers: hero.querySelectorAll(".awakening-hair").length === 0,
        posterFallback: poster.complete && poster.naturalWidth > 0,
        noDuplicatePoster: getComputedStyle(poster).opacity === "0",
        eyesOnlyMask: getComputedStyle(
          hero.querySelector(".hero-avatar-closed"),
        ).maskImage.includes("radial-gradient"),
        cachedArtwork: [
          ...hero.querySelectorAll(
            ".awakening-face, .awakening-crown, .awakening-strand image, .awakening-light",
          ),
        ].every(
          (node) =>
            (node.getAttribute("href") || node.src) ===
              new URL(poster.currentSrc, location.href).href ||
            node.getAttribute("href") === poster.currentSrc,
        ),
        oldSparkles: hero.querySelectorAll(".guardian-jewels").length,
        faceIsFixed: getComputedStyle(hero.querySelector(".awakening-face")).transform === "none",
      };
    });
    assert.ok(evidence.overflow <= 1 && evidence.centered && evidence.fits);
    near(evidence.duration, 14000 / speed);
    near(evidence.hairDelay, introOffset - trimStart);
    near(evidence.eyeClock.duration, eyeOpening);
    near(evidence.eyeClock.delay, -trimStart);
    near(evidence.depthClock.duration, 3000 / speed);
    near(evidence.depthClock.delay, eyeOpening - trimStart);
    near(evidence.crownClock.duration, 2000 / speed);
    near(evidence.crownClock.delay, 6500 / speed + introOffset - trimStart);
    assert.equal(evidence.meshCount, 6);
    assert.ok(evidence.triangles > 0);
    assert.ok(
      evidence.necklaceEndTimes.every(
        (time) => Math.abs(time - (14000 / speed + introOffset - trimStart)) < 0.02,
      ),
    );
    assert.equal(evidence.strands, 16);
    assert.equal(evidence.curlMasks, 16);
    assert.equal(evidence.beads, 14);
    assert.ok(evidence.curvedMasks);
    assert.ok(evidence.singleShot && evidence.noWholeHairLayers);
    assert.ok(evidence.posterFallback && evidence.cachedArtwork);
    assert.ok(evidence.noDuplicatePoster && evidence.eyesOnlyMask);
    assert.equal(evidence.oldSparkles, 0);
    assert.ok(evidence.faceIsFixed);
    await page.evaluate(
      ({ speed, introOffset, trimStart }) => {
        for (const node of document.querySelectorAll(
          ".awakening-avatar *, .hero-avatar-closed, .guardian-bat, .guardian-ambient-clouds",
        )) {
          for (const animation of node.getAnimations()) {
            animation.currentTime = 11000 / speed + introOffset - trimStart;
          }
        }
      },
      { speed, introOffset, trimStart },
    );
    await page.screenshot({ path: `${output}/hero-${width}.png` });
    await page.locator(".hero-emblem-stage").screenshot({ path: `${output}/avatar-${width}.png` });
    await page.getByRole("button", { name: "Pause homepage animations" }).click();
    const paused = await page.evaluate(() =>
      [...document.querySelectorAll(".awakening-strand, .awakening-ray")].every((node) =>
        node.getAnimations().every((animation) => animation.playState === "paused"),
      ),
    );
    assert.ok(paused);
    await page.getByRole("button", { name: "Play homepage animations" }).click();
    await page.locator(".hero-emblem-stage").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector("#hero").dataset.guardianMotion === "active",
    );
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll(".awakening-strand")].every((node) =>
          node.getAnimations().some((animation) => animation.playState === "running"),
        ),
      ),
    );
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForFunction(() => document.querySelector("#hero").dataset.motion === "paused");
    if (width === 390) {
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector('.awakening-avatar[data-ready="true"]');
      await page.locator("#hero .royal-hero-action-secondary").click();
      await page.waitForURL("**/events");
      await page.locator(".awakening-avatar").waitFor({ state: "detached" });
      assert.equal(await page.locator(".awakening-avatar").count(), 0);
      await page.goto(base);
      await page.locator("#hero .hero-primary-cta").click();
      await page.waitForURL("**/register");
      await page.locator("#hero").waitFor({ state: "detached" });
      await page.locator("h1").waitFor({ state: "visible" });
      assert.ok(await page.locator("h1").isVisible());
    }
    assert.deepEqual(errors, []);
    results.push({ ...evidence, pauseControl: paused, errors });
    console.log(`PASS ${width} × ${height}`);
    await context.close();
  }
  // Deterministic phase checks in a separate context so seeking/pausing does
  // not interfere with the real pause-button and visibility checks above.
  const phaseContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await phaseContext.addInitScript(() => sessionStorage.setItem("cerebrexia:entrance-seen", "1"));
  const phasePage = await phaseContext.newPage();
  await phasePage.goto(base);
  await phasePage.waitForSelector('.awakening-avatar[data-ready="true"]');
  await phasePage.locator(".hero-emblem-stage").scrollIntoViewIfNeeded();
  await phasePage.waitForFunction(
    () => document.querySelector("#hero").dataset.guardianMotion === "active",
  );
  const sample = (time) =>
    phasePage.evaluate(
      (time) => {
        for (const node of document.querySelectorAll(".awakening-avatar *, .hero-avatar-closed")) {
          for (const animation of node.getAnimations()) {
            animation.pause();
            animation.currentTime = time;
          }
        }
        return {
          scales: [...document.querySelectorAll(".awakening-strand")].map(
            (node) => new DOMMatrix(getComputedStyle(node).transform).a,
          ),
          anchors: [...document.querySelectorAll(".awakening-strand")].map(
            (node) => getComputedStyle(node).transformOrigin,
          ),
          eyes: Number(getComputedStyle(document.querySelector(".hero-avatar-closed")).opacity),
          depth: Number(getComputedStyle(document.querySelector(".awakening-eye-depth")).opacity),
          crown: Number(getComputedStyle(document.querySelector(".awakening-crown")).opacity),
          scalp: Number(getComputedStyle(document.querySelector(".awakening-scalp")).opacity),
          facet: Number(
            getComputedStyle(document.querySelector(".awakening-facet-current")).opacity,
          ),
          gem: Number(getComputedStyle(document.querySelector(".awakening-crown-light")).opacity),
          beads: [...document.querySelectorAll(".awakening-bead")].map((node) =>
            Number(getComputedStyle(node).opacity),
          ),
          rays: [...document.querySelectorAll(".awakening-ray")].map((node) =>
            Number(getComputedStyle(node).opacity),
          ),
        };
      },
      Math.max(
        0,
        (time <= 3500 ? (time * eyeOpening) / 3500 : time / speed + introOffset) - trimStart,
      ),
    );
  const early = await sample(0);
  await phasePage
    .locator(".hero-emblem-stage")
    .screenshot({ path: `${output}/phase-0-crownless.png` });
  const opening = await sample(1750);
  await phasePage
    .locator(".hero-emblem-stage")
    .screenshot({ path: `${output}/phase-950-opening.png` });
  const growing = await sample(6000);
  const open = await sample(3500);
  await phasePage
    .locator(".hero-emblem-stage")
    .screenshot({ path: `${output}/phase-2200-open.png` });
  const peak = await sample(11000);
  await phasePage
    .locator(".hero-emblem-stage")
    .screenshot({ path: `${output}/phase-6486-crowned.png` });
  assert.ok(peak.scales.every((scale, index) => scale > early.scales[index] + 0.025));
  assert.ok(new Set(growing.scales).size > 4, "Locks extend at staggered times, not as one block");
  assert.ok(new Set(open.anchors).size === 16, "Each lock uses its own scalp-side anchor");
  assert.equal(early.eyes, 1);
  assert.equal(open.eyes, 0);
  assert.equal(open.depth, 0);
  assert.equal(open.crown, 0);
  const depthMid = await sample(5000);
  const depthEnd = await sample(6500);
  assert.ok(depthMid.depth > 0 && depthMid.depth < 0.74);
  assert.equal(depthEnd.depth, 0.74);
  assert.equal(depthEnd.crown, 0);
  assert.equal(peak.crown, 1);
  assert.equal(peak.scalp, 0);
  assert.ok(peak.gem > 0.1 && peak.facet > 0.1);
  const necklaceRise = await sample(4000);
  assert.ok(
    necklaceRise.beads[0] > necklaceRise.beads[6],
    "Bead illumination begins at the necklace bottom",
  );
  assert.ok(peak.rays.every((opacity) => opacity > 0.1));
  const final = await sample(14000);
  const held = await sample(30000);
  assert.equal(final.eyes, 0);
  assert.equal(final.crown, 1);
  assert.ok(final.beads.every((opacity) => opacity === 0.58));
  assert.deepEqual(held, final, "Final open-eye pose holds; awakening does not re-close the eyes");
  results.push({ timeline: { early, opening, open, depthMid, depthEnd, peak, final, held } });
  console.log(
    "PASS only first 0.3s trimmed: original eye/effect rates, 8.2s total and held open-eye final pose",
  );
  await phaseContext.close();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => sessionStorage.setItem("cerebrexia:entrance-seen", "1"));
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForSelector('.awakening-avatar[data-ready="true"]', { state: "attached" });
  const reduced = await page.evaluate(() => ({
    animation: getComputedStyle(document.querySelector(".awakening-avatar")).display,
    poster: getComputedStyle(document.querySelector(".hero-avatar-open")).opacity,
    eyes: getComputedStyle(document.querySelector(".hero-avatar-closed")).display,
  }));
  assert.deepEqual(reduced, { animation: "none", poster: "1", eyes: "none" });
  results.push({ reducedMotion: reduced });
  console.log("PASS reduced-motion still artwork");
  await context.close();
  // Failure modes must keep the original portrait available, not a blank face.
  const fallbackContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fallbackContext.addInitScript(() =>
    sessionStorage.setItem("cerebrexia:entrance-seen", "1"),
  );
  await fallbackContext.route("**/*crownless-cleanplate*", (route) =>
    route.request().resourceType() === "image" ? route.abort() : route.continue(),
  );
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.goto(base);
  await fallbackPage.waitForFunction(() => {
    const poster = document.querySelector(".hero-avatar-open");
    return poster.complete && poster.naturalWidth > 0;
  });
  assert.equal(await fallbackPage.locator(".awakening-avatar").getAttribute("data-ready"), "false");
  assert.equal(
    await fallbackPage
      .locator(".hero-avatar-open")
      .evaluate((node) => getComputedStyle(node).opacity),
    "1",
  );
  assert.equal(
    await fallbackPage
      .locator(".hero-avatar-closed")
      .evaluate((node) => getComputedStyle(node).opacity),
    "0",
  );
  console.log("PASS failed clean-plate request retains original open-eye portrait");
  await fallbackContext.close();

  const noGlContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await noGlContext.addInitScript(() => {
    sessionStorage.setItem("cerebrexia:entrance-seen", "1");
    const nativeContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : nativeContext.call(this, type, ...args);
    };
  });
  const noGlPage = await noGlContext.newPage();
  const noGlErrors = [];
  noGlPage.on("pageerror", (error) => noGlErrors.push(error.message));
  await noGlPage.goto(base);
  await noGlPage.waitForSelector('.awakening-avatar[data-ready="true"]');
  await noGlPage.locator(".hero-emblem-stage").scrollIntoViewIfNeeded();
  await noGlPage.waitForFunction(() => document.querySelector("#hero").dataset.awakened === "true");
  await noGlPage.waitForFunction(
    () => document.querySelector("#hero").dataset.guardianMotion === "active",
  );
  await noGlPage.waitForFunction(
    () => document.querySelector(".hero-avatar-closed").getAnimations().length > 0,
  );
  await noGlPage.locator(".hero-avatar-closed").evaluate(
    (node, finalTime) => {
      node.getAnimations().forEach((animation) => {
        animation.pause();
        animation.currentTime = finalTime;
      });
    },
    14000 / speed + introOffset - trimStart,
  );
  assert.equal(
    await noGlPage
      .locator(".hero-avatar-closed")
      .evaluate((node) => getComputedStyle(node).opacity),
    "0",
  );
  assert.equal(await noGlPage.locator(".awakening-eye-depth").getAttribute("data-depth"), null);
  assert.equal(
    await noGlPage
      .locator(".awakening-eye-depth")
      .evaluate((node) => getComputedStyle(node).visibility),
    "hidden",
  );
  assert.deepEqual(noGlErrors, []);
  console.log("PASS unsupported WebGL retains original eyes with no runtime error");
  await noGlContext.close();
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
