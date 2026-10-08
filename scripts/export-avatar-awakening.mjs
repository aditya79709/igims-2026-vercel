import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Local review only: no uploads, app-file edits, auth or database operations.
const testFrame = process.argv.includes("--test-frame");
const ffmpeg =
  process.env.FFMPEG_PATH ||
  "/Applications/Genspark Claw.app/Contents/Resources/app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg";
const output = fileURLToPath(new URL("../output/playwright/avatar-awakening/", import.meta.url));
const videoPath = `${output}/royal-awakening-v2-1080p.mp4`;
const eyePreviewPath = `${output}/royal-awakening-v2-eye-opening-3s.mp4`;
const fps = 30;
const frames = 420;
const encoderCheck = spawnSync(ffmpeg, ["-hide_banner", "-encoders"], { encoding: "utf8" });
assert.equal(encoderCheck.status, 0, "Set FFMPEG_PATH to an existing local FFmpeg binary");
assert.match(encoderCheck.stdout, /\blibx264\b/, "The local encoder must support libx264");
await mkdir(output, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
let encoder;
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  await page.addInitScript(() => {
    sessionStorage.setItem("cerebrexia:entrance-seen", "1");
    sessionStorage.setItem("cerebrexia:opening-google-prompt-dismissed", "1");
  });
  await page.goto("http://127.0.0.1:8083/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.awakening-avatar[data-ready="true"]');
  await page.locator(".hero-emblem-stage").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("#hero").dataset.awakened === "true");
  await page.waitForSelector('.hero-emblem-stage .awakening-eye-depth[data-depth="mesh"]');

  // Clone only the portrait into a browser-local scene; preserve CSS ancestry.
  await page.evaluate(async () => {
    const original = document.querySelector(".hero-emblem-stage");
    const stage = original.cloneNode(true);
    // cloneNode omits canvas pixels; retain the original on-demand WebGL render.
    const originals = [...original.querySelectorAll("canvas")];
    const copies = [...stage.querySelectorAll("canvas")];
    for (const [index, canvas] of copies.entries()) {
      const context = canvas.getContext("2d");
      context.drawImage(originals[index], 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      if (!pixels.some((value, channel) => channel % 4 === 3 && value > 0)) {
        throw new Error("WebGL eye snapshot is blank; wait for its static render before exporting");
      }
      canvas.dataset.exportSnapshot = "true";
    }
    // Cloned SVG resources need unique IDs, even while the site is hidden.
    for (const node of stage.querySelectorAll("[id]")) node.id = `video-${node.id}`;
    for (const node of stage.querySelectorAll("*")) {
      for (const attribute of [...node.attributes]) {
        if (attribute.value.includes("url(#")) {
          node.setAttribute(
            attribute.name,
            attribute.value.replace(/url\(#([^)]+)\)/g, "url(#video-$1)"),
          );
        }
      }
    }
    const source = stage.querySelector(".hero-avatar-open").src;
    const responsiveSource = original.querySelector(".hero-avatar-open").currentSrc;
    for (const image of stage.querySelectorAll("img")) {
      image.removeAttribute("srcset");
      image.removeAttribute("sizes");
    }
    for (const image of stage.querySelectorAll(".awakening-art image")) {
      // Upgrade only responsive copies of the original; preserve clean plates.
      if (new URL(image.getAttribute("href"), location.href).href === responsiveSource) {
        image.setAttribute("href", source);
      }
    }
    for (const image of stage.querySelectorAll(".awakening-light")) {
      if (image.src === responsiveSource) image.src = source;
    }
    const scene = document.createElement("main");
    scene.id = "avatar-video-scene";
    scene.className = "home-premium royal-home";
    const hero = document.createElement("section");
    hero.id = "hero";
    hero.className = "royal-hero hero-guardian hero-cinematic";
    hero.dataset.awakened = "true";
    hero.dataset.motion = "active";
    hero.dataset.guardianMotion = "active";
    hero.append(stage);
    scene.append(hero);
    document.body.append(scene);
    await Promise.all([...stage.querySelectorAll("img")].map((image) => image.decode()));
    await Promise.all(
      [
        ...new Set(
          [...stage.querySelectorAll("svg image")].map((node) => node.getAttribute("href")),
        ),
      ].map((href) => {
        const image = new Image();
        image.src = href;
        return image.decode();
      }),
    );
    window.scrollTo(0, 0);
  });
  await page.addStyleTag({
    content: `
    html, body { margin: 0 !important; width: 1920px !important; height: 1080px !important; overflow: hidden !important; }
    body > *:not(#avatar-video-scene) { display: none !important; }
    #avatar-video-scene, #avatar-video-scene * { transition: none !important; }
    #avatar-video-scene { position: fixed !important; inset: 0 !important; width: 1920px !important; height: 1080px !important; padding: 0 !important; margin: 0 !important; overflow: hidden !important; background: radial-gradient(ellipse at 50% 59%, #171319 0%, #0d0d11 48%, #08090c 100%) !important; }
    #avatar-video-scene > #hero { position: absolute !important; inset: 0 !important; min-height: 0 !important; height: 1080px !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; background: transparent !important; display: block !important; }
    #avatar-video-scene::before, #avatar-video-scene::after, #avatar-video-scene > #hero::before, #avatar-video-scene > #hero::after, #avatar-video-scene .hero-emblem-stage::before, #avatar-video-scene .hero-emblem-stage::after { display: none !important; }
    #avatar-video-scene > #hero .hero-emblem-stage { position: absolute !important; left: 560px !important; top: 180px !important; width: 800px !important; height: 800px !important; max-width: none !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; transform: none !important; contain: layout style !important; }
    /* Preserve the approved 14-second source export; homepage playback is 1.75×. */
    #avatar-video-scene > #hero .hero-guardian-art, #avatar-video-scene > #hero .royal-avatar-float { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; margin: 0 !important; overflow: visible !important; transform: none !important; animation: none !important; mask-image: none !important; --awakening-speed: 1 !important; --eye-opening-duration: 3.5s !important; --awakening-intro-offset: 0s !important; --awakening-trim-start: 0s !important; }
    #avatar-video-scene .guardian-bat, #avatar-video-scene .guardian-ambient-clouds, #avatar-video-scene .guardian-environment-image { display: none !important; }
  `,
  });
  const evidence = await page.evaluate(() => {
    const stage = document.querySelector("#avatar-video-scene .hero-emblem-stage");
    const animations = stage.getAnimations({ subtree: true });
    for (const animation of animations) animation.pause();
    return {
      width: innerWidth,
      height: innerHeight,
      portrait: stage.getBoundingClientRect().toJSON(),
      animations: animations.length,
      durations: [...new Set(animations.map((animation) => animation.effect.getTiming().duration))],
      eyeSnapshots: stage.querySelectorAll('canvas[data-export-snapshot="true"]').length,
      clocks: Object.fromEntries(
        [
          ".hero-avatar-closed",
          ".awakening-eye-depth",
          ".awakening-crown",
          ".awakening-strand",
        ].map((selector) => {
          const timing = stage.querySelector(selector).getAnimations()[0].effect.getTiming();
          return [
            selector,
            { duration: timing.duration, delay: timing.delay, iterations: timing.iterations },
          ];
        }),
      ),
    };
  });
  assert.equal(evidence.width, 1920);
  assert.equal(evidence.height, 1080);
  assert.equal(evidence.portrait.width, 800);
  assert.ok(evidence.animations > 0, "Avatar must have seekable CSS animations");
  assert.ok(evidence.eyeSnapshots > 0, "Capture the original WebGL eye render before cloning");
  assert.deepEqual(evidence.clocks[".hero-avatar-closed"], {
    duration: 3500,
    delay: 0,
    iterations: 1,
  });
  assert.deepEqual(evidence.clocks[".awakening-eye-depth"], {
    duration: 3000,
    delay: 3500,
    iterations: 1,
  });
  assert.deepEqual(evidence.clocks[".awakening-crown"], {
    duration: 2000,
    delay: 6500,
    iterations: 1,
  });
  assert.equal(evidence.clocks[".awakening-strand"].duration, 14000);

  const seek = (time) =>
    page.evaluate(async (time) => {
      const stage = document.querySelector("#avatar-video-scene .hero-emblem-stage");
      const animations = stage.getAnimations({ subtree: true });
      for (const animation of animations) animation.pause();
      await Promise.all(animations.map((animation) => animation.ready));
      for (const animation of animations) {
        animation.currentTime = time;
      }
      // SVG masks/filters need a committed paint after seeking, not only style resolution.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, time);
  const pose = () =>
    page.evaluate(() => {
      const stage = document.querySelector("#avatar-video-scene .hero-emblem-stage");
      const opacity = (selector) => Number(getComputedStyle(stage.querySelector(selector)).opacity);
      return {
        eyesClosed: opacity(".hero-avatar-closed"),
        depth: opacity(".awakening-eye-depth"),
        crown: opacity(".awakening-crown"),
      };
    });
  await seek(0);
  const start = await pose();
  assert.deepEqual(start, { eyesClosed: 1, depth: 0, crown: 0 });
  await page.screenshot({ path: `${output}/royal-awakening-v2-start.png`, scale: "css" });
  for (const [time, name] of [
    [3500, "eyes-open-3.5s"],
    [6500, "depth-complete-6.5s"],
    [8500, "crown-revealed-8.5s"],
  ]) {
    await seek(time);
    await page.screenshot({ path: `${output}/royal-awakening-v2-${name}.png`, scale: "css" });
  }
  await seek(14000);
  const end = await pose();
  assert.equal(end.eyesClosed, 0);
  assert.equal(end.crown, 1);
  assert.ok(end.depth > 0.7, "Retained WebGL eye detail must stay visible at the held end pose");
  await page.screenshot({ path: `${output}/royal-awakening-v2-end.png`, scale: "css" });
  console.log(
    "PASS single-shot: closed eyes/crown hidden at start; open eyes/crown revealed at14s",
  );
  console.log(
    `READY ${evidence.width}x${evidence.height}; portrait ${evidence.portrait.width}px; ${evidence.animations} animations; ${evidence.durations.join(",")}ms`,
  );
  if (!testFrame) {
    encoder = spawn(
      ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-n",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-framerate",
        String(fps),
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(fps),
        "-movflags",
        "+faststart",
        videoPath,
      ],
      { stdio: ["pipe", "ignore", "pipe"] },
    );
    let encoderErrors = "";
    encoder.stderr.on("data", (chunk) => {
      encoderErrors += chunk;
    });
    encoder.stdin.on("error", () => {});
    const complete = new Promise((resolve, reject) => {
      encoder.once("error", reject);
      encoder.once("close", (code) =>
        code === 0 ? resolve() : reject(new Error(encoderErrors || `FFmpeg exited ${code}`)),
      );
    });
    complete.catch(() => {});
    for (let frame = 0; frame < frames; frame++) {
      await seek((frame * 1000) / fps);
      const png = await page.screenshot({ scale: "css" });
      assert.ok(!encoder.stdin.destroyed, encoderErrors || "FFmpeg input closed early");
      if (!encoder.stdin.write(png)) await once(encoder.stdin, "drain");
      if ((frame + 1) % 60 === 0 || frame === frames - 1)
        console.log(`Rendered ${frame + 1}/${frames}`);
    }
    encoder.stdin.end();
    await complete;
    const verify = spawnSync(
      ffmpeg,
      [
        "-hide_banner",
        "-v",
        "info",
        "-xerror",
        "-i",
        videoPath,
        "-progress",
        "pipe:1",
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8" },
    );
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stderr, /Video: h264.*yuv420p.*1920x1080.*30 fps/);
    assert.match(verify.stderr, /Duration: 00:00:14\.00,/);
    assert.match(verify.stdout, /frame=420\s/);
    console.log(`EXPORTED ${videoPath} (420 frames, 14 seconds, H.264)`);
    const preview = spawnSync(
      ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-n",
        "-i",
        videoPath,
        "-vf",
        "trim=start_frame=105:end_frame=195,setpts=PTS-STARTPTS",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(fps),
        "-movflags",
        "+faststart",
        eyePreviewPath,
      ],
      { encoding: "utf8" },
    );
    assert.equal(preview.status, 0, preview.stderr);
    const previewVerify = spawnSync(
      ffmpeg,
      [
        "-hide_banner",
        "-v",
        "info",
        "-xerror",
        "-i",
        eyePreviewPath,
        "-progress",
        "pipe:1",
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8" },
    );
    assert.equal(previewVerify.status, 0, previewVerify.stderr);
    assert.match(previewVerify.stderr, /Video: h264.*yuv420p.*1920x1080.*30 fps/);
    assert.match(previewVerify.stderr, /Duration: 00:00:03\.00,/);
    assert.match(previewVerify.stdout, /frame=90\s/);
    console.log(`EXPORTED ${eyePreviewPath} (90 frames, exact source interval 3.5–6.5s)`);
  }
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await browser.close();
}
