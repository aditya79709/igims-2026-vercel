import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  OPENING_DURATION_MS,
  OPENING_HANDOFF_MS,
  OPENING_REVEAL_AT_MS,
  openingProgress,
} from "../src/components/motion/opening-timeline.ts";

test("progress is monotonic, bounded and completes without a separate waiting phase", () => {
  let previous = 0;
  for (let elapsed = -20; elapsed <= OPENING_DURATION_MS + 20; elapsed += 4) {
    const value = openingProgress(elapsed);
    assert.ok(value >= previous && value >= 0 && value <= 100);
    previous = value;
  }
  assert.equal(openingProgress(0), 0);
  assert.equal(openingProgress(OPENING_DURATION_MS / 2), 50);
  assert.equal(openingProgress(OPENING_DURATION_MS), 100);
  assert.equal(OPENING_REVEAL_AT_MS + OPENING_HANDOFF_MS, OPENING_DURATION_MS);
});

test("the opening never imports a late renderer or hides its fallback on readiness", async () => {
  const source = await readFile(
    new URL("../src/components/site/Preloader.tsx", import.meta.url),
    "utf8",
  );
  const css = await readFile(
    new URL("../src/components/motion/opening-scene.css", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(source, /createOpeningScene|canvasRef|resourcesPending/);
  assert.doesNotMatch(css, /data-scene-ready/);
  assert.match(css, /::backdrop\s*\{[\s\S]*?background: transparent/);
  assert.match(source, /firstChild\.nodeValue/);
  assert.match(source, /onPhaseChange\?\.\("revealing"\)/);
  assert.match(source, /decisionRef\.current === null/);
  assert.match(source, /onPhaseChange\?\.\(decisionRef\.current \? "playing" : "ready"\)/);
  const fire = await readFile(
    new URL("../src/components/motion/opening-fire.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /fire\?\.draw\(fraction\)/);
  assert.match(source, /fire\?\.dispose\(\)/);
  assert.match(fire, /Math\.sqrt\(650_000/);
  assert.match(fire, /webglcontextlost/);
  assert.match(fire, /canvas\.dataset\.fire = "fallback"/);
  assert.doesNotMatch(fire, /import\(|requestAnimationFrame|from "three"/);
  assert.match(css, /opacity: 0\.78/);
  assert.match(css, /@keyframes entrance-cloud-front/);
});

test("homepage motion and interactive rendering share the explicit opening boundary", async () => {
  const hero = await readFile(new URL("../src/components/site/Hero.tsx", import.meta.url), "utf8");
  const avatar = await readFile(
    new URL("../src/components/motion/RoyalAvatar.tsx", import.meta.url),
    "utf8",
  );
  assert.match(hero, /enabled=\{openingPhase !== "pending" && !reduceMotion\}/);
  assert.match(hero, /paused=\{openingPhase !== "ready"/);
  assert.match(hero, /data-motion=\{active && !reduceMotion && !overlayOpen && openingPhase === "ready"/);
  assert.match(avatar, /!element \|\| !enabled \|\| matchMedia/);
  assert.match(avatar, /cancelIdleCallback/);
});

test("opening image variants fit the small portrait instead of downloading full source images", async () => {
  const source = await readFile(
    new URL("../src/components/site/Preloader.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /royal-384\.png/);
  assert.match(source, /royal-768\.png/);
  assert.match(source, /eyes-closed-384\.png/);
  assert.doesNotMatch(source, /royal-1024\.png|royal\.png|eyes-closed\.png/);
});

test("exit paths own cancellation and restore scrolling rather than relying on animationend", async () => {
  const source = await readFile(
    new URL("../src/components/site/Preloader.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /cancelAnimationFrame\(frame\)/);
  assert.match(source, /progressAnimation\?\.cancel\(\)/);
  assert.match(source, /document\.body\.style\.overflow = previousOverflow/);
  assert.match(source, /document\.removeEventListener\("visibilitychange", onVisibility\)/);
  assert.match(source, /if \(document\.hidden\) dismiss\(\)/);
  assert.doesNotMatch(source, /onAnimationEnd|animationend/);
});
