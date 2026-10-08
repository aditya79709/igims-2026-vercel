import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Local presentation checks only. No login, checkout, email, entry or database writes.
const base = "http://127.0.0.1:8083";
const group = process.argv.find((arg) => arg.startsWith("--group="))?.split("=")[1];
assert.ok(["opening", "wallet", "orbs"].includes(group), "Choose an inspected check group");
const output = new URL("../output/playwright/interface-refinement/", import.meta.url);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const evidence = [];
const sizes = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [667, 375],
];
const screenshot = (page, name) =>
  page.screenshot({ path: fileURLToPath(new URL(name, output)), fullPage: true });

async function run(name, options, check) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Keep all requests local, including sample QR actions.
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === base ? route.continue() : route.abort(),
  );
  try {
    const result = await check(page);
    assert.deepEqual(errors, [], "Browser runtime errors");
    evidence.push({ name, ...result });
  } finally {
    await context.close();
  }
}
async function fits(page) {
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "Horizontal page overflow",
  );
}

try {
  if (group === "opening") {
    for (const [width, height] of sizes) {
      await run(`opening ${width}x${height}`, { viewport: { width, height } }, async (page) => {
        await page.addInitScript(() => {
          window.__intro = { frames: [], started: 0, ended: 0, completed: 0 };
          const observer = new MutationObserver(() => {
            const dialog = document.querySelector(".awakening-entrance[open]");
            if (!dialog || window.__intro.started) return;
            observer.disconnect();
            const data = window.__intro;
            data.started = performance.now();
            const sample = () => {
              if (!dialog.isConnected) {
                data.ended = performance.now();
                return;
              }
              const bar = dialog.querySelector('[role="progressbar"]');
              const value = Number(bar.getAttribute("aria-valuenow"));
              if (value === 100 && !data.completed) data.completed = performance.now();
              data.frames.push({
                at: performance.now() - data.started,
                value,
                width: bar.firstElementChild.getBoundingClientRect().width,
                rays: Number(
                  getComputedStyle(dialog.querySelector(".awakening-entrance-rays")).opacity,
                ),
                jewels: Number(
                  getComputedStyle(dialog.querySelector(".awakening-entrance-jewels")).opacity,
                ),
              });
              requestAnimationFrame(sample);
            };
            requestAnimationFrame(sample);
          });
          observer.observe(document, { subtree: true, childList: true, attributes: true });
        });
        await page.goto(base + "/?entrance=preview", { waitUntil: "domcontentloaded" });
        const dialog = page.locator(".awakening-entrance[open]");
        await dialog.waitFor();
        assert.equal(await page.getByText("Your festival awaits", { exact: true }).count(), 1);
        assert.equal(
          await page.getByRole("button", { name: "Skip opening animation" }).innerText(),
          "Skip intro ↗",
        );
        assert.equal(
          await page
            .locator(".awakening-entrance-sequence-label > span")
            .first()
            .evaluate((node) => getComputedStyle(node).textTransform),
          "none",
        );
        await page.waitForFunction(
          () =>
            Number(
              document
                .querySelector('.awakening-entrance [role="progressbar"]')
                ?.getAttribute("aria-valuenow"),
            ) >= 40,
        );
        const boxes = await dialog
          .locator(
            ".awakening-entrance-portrait, .awakening-entrance-copy, .awakening-entrance-controls",
          )
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const r = node.getBoundingClientRect();
              return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
            }),
          );
        for (const box of boxes)
          assert.ok(
            box.left >= -1 && box.top >= -1 && box.right <= width + 1 && box.bottom <= height + 1,
            "Clipped intro content",
          );
        assert.ok(boxes[1].bottom <= boxes[2].top, "Opening copy overlaps controls");
        if ([390, 1440].includes(width)) await screenshot(page, `opening-${width}.png`);
        await page.waitForFunction(
          () =>
            Number(
              document
                .querySelector('.awakening-entrance [role="progressbar"]')
                ?.getAttribute("aria-valuenow"),
            ) >= 82,
        );
        if ([390, 1440].includes(width)) await screenshot(page, `opening-final-${width}.png`);
        await dialog.waitFor({ state: "detached" });
        await page.waitForFunction(() => window.__intro.ended > 0);
        const timing = await page.evaluate(() => window.__intro);
        assert.ok(
          timing.frames.some((frame) => frame.value === 100),
          "Opening never displays 100%",
        );
        assert.ok(timing.ended - timing.started <= 3700, "Opening exceeded bounded duration");
        const handoffMs = timing.ended - timing.completed;
        assert.ok(
          handoffMs >= 0 && handoffMs <= 250,
          "100% did not hand off promptly to the homepage",
        );
        const finalFrames = timing.frames.filter((frame) => frame.value >= 80 && frame.value <= 97);
        assert.ok(finalFrames.length >= 5, "Final stretch was not observed");
        for (const effect of ["rays", "jewels"]) {
          const levels = finalFrames.map((frame) => frame[effect]);
          assert.ok(Math.min(...levels) > 0.15, `${effect} disappeared during the final stretch`);
          assert.ok(
            Math.max(...levels) - Math.min(...levels) > 0.08,
            `${effect} stopped changing during the final stretch`,
          );
        }
        let longestPlateau = 0,
          since = 0;
        for (let i = 1; i < timing.frames.length; i++) {
          assert.ok(timing.frames[i].value >= timing.frames[i - 1].value, "Counter went backwards");
          assert.ok(
            timing.frames[i].width + 1 >= timing.frames[i - 1].width,
            "Progress bar went backwards",
          );
          if (timing.frames[i].value !== timing.frames[i - 1].value) {
            if (timing.frames[i - 1].value < 100)
              longestPlateau = Math.max(
                longestPlateau,
                timing.frames[i].at - timing.frames[since].at,
              );
            since = i;
          }
        }
        assert.ok(longestPlateau < 250, `Visible counter stalled for ${longestPlateau}ms`);
        assert.notEqual(
          await page.evaluate(() => getComputedStyle(document.body).overflow),
          "hidden",
        );
        await fits(page);
        return {
          durationMs: timing.ended - timing.started,
          handoffMs,
          longestPlateauMs: longestPlateau,
          finalStretchFrames: finalFrames.length,
        };
      });
    }
    for (const action of ["skip", "escape", "reduced", "delayed"]) {
      await run(
        `opening safety ${action}`,
        { reducedMotion: action === "reduced" ? "reduce" : "no-preference" },
        async (page) => {
          if (action === "delayed")
            await page.route(/opening-scene\.ts/, async (route) => {
              await new Promise((resolve) => setTimeout(resolve, 5500));
              await route.continue().catch(() => {});
            });
          await page.goto(base + "/?entrance=preview", { waitUntil: "domcontentloaded" });
          const dialog = page.locator(".awakening-entrance[open]");
          if (action === "reduced") {
            await page.waitForTimeout(300);
            assert.equal(await dialog.count(), 0);
          } else {
            await dialog.waitFor();
            if (action === "skip")
              await page.getByRole("button", { name: "Skip opening animation" }).click();
            if (action === "escape") await page.keyboard.press("Escape");
            if (action === "delayed") {
              assert.equal(
                await page
                  .locator(".awakening-entrance-ignition")
                  .evaluate((node) => getComputedStyle(node).visibility),
                "visible",
              );
              assert.equal(await page.locator('[data-loading-orb="20"]').count(), 1);
            }
            await dialog.waitFor({ state: "detached", timeout: 3700 });
          }
          assert.notEqual(
            await page.evaluate(() => getComputedStyle(document.body).overflow),
            "hidden",
          );
          return { unlocked: true };
        },
      );
    }
  }

  if (group === "wallet") {
    for (const [width, height] of sizes) {
      await run(`wallet ${width}x${height}`, { viewport: { width, height } }, async (page) => {
        await page.goto(base + "/profile?preview=tickets", { waitUntil: "domcontentloaded" });
        const details = page.locator("#pass-details");
        const passButtons = page.locator(".profile-ticket-item");
        await passButtons.first().waitFor();
        const total = await passButtons.count();
        assert.ok(total > 1);
        assert.equal(await details.locator(".festival-pass").count(), 1);
        assert.equal(await passButtons.first().getAttribute("aria-pressed"), "true");
        await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).waitFor();
        if ([390, 1440].includes(width)) {
          await page.locator("#ticket-wallet").scrollIntoViewIfNeeded();
          await page
            .locator(".profile-ticket-wallet")
            .screenshot({ path: fileURLToPath(new URL(`wallet-${width}.png`, output)) });
        }
        const trigger = page.getByRole("button", { name: "Enlarge entry QR", exact: true });
        await trigger.click();
        const dialog = page.getByRole("dialog");
        await dialog.waitFor();
        assert.equal(
          await dialog.getByAltText("Full-size entry QR").getAttribute("src"),
          await trigger.locator("img").getAttribute("src"),
        );
        const qrDownload = page.waitForEvent("download");
        await dialog.getByRole("link", { name: "Download QR image" }).click();
        const download = await qrDownload;
        assert.ok(download.suggestedFilename().endsWith("-QR.png"));
        assert.ok((await fs.stat(await download.path())).size > 1000);
        if ([390, 1440].includes(width)) await screenshot(page, `qr-${width}.png`);
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
        assert.ok(
          await trigger.evaluate((node) => node === document.activeElement),
          "QR trigger focus was not restored",
        );
        await passButtons.last().click();
        assert.equal(await details.locator(".festival-pass").count(), 1);
        assert.equal(await passButtons.last().getAttribute("aria-pressed"), "true");
        assert.equal(
          await details.getByRole("button", { name: "Enlarge entry QR", exact: true }).count(),
          0,
        );
        assert.ok(await details.getByText("Athletics", { exact: true }).isVisible());
        assert.equal(await details.getByText("ABHINAY", { exact: true }).count(), 0);
        assert.ok(await details.getByRole("button", { name: "Download PDF" }).isDisabled());
        await page.getByRole("button", { name: "Show all tickets", exact: true }).click();
        assert.equal(await details.locator(".festival-pass").count(), total);
        assert.equal(await page.locator('.profile-ticket-item[aria-pressed="true"]').count(), 0);
        await passButtons.first().focus();
        await page.keyboard.press("Enter");
        assert.equal(await details.locator(".festival-pass").count(), 1);
        assert.equal(await passButtons.first().getAttribute("aria-pressed"), "true");
        await page.getByRole("button", { name: "Show all tickets", exact: true }).click();
        await page.getByRole("button", { name: "Show selected ticket", exact: true }).click();
        assert.equal(await details.locator(".festival-pass").count(), 1);
        await fits(page);
        return { selectedOnly: true, explicitAll: true, qrDownload: true, keyboardAndFocus: true };
      });
    }
    await run("preferred pass deep link", {}, async (page) => {
      await page.goto(base + "/profile?preview=tickets&pass=preview-pending-pass", {
        waitUntil: "domcontentloaded",
      });
      await page.locator('.profile-ticket-item[aria-pressed="true"]').waitFor();
      assert.ok(
        await page.locator("#pass-details").getByText("Athletics", { exact: true }).isVisible(),
      );
      assert.equal(await page.locator("#pass-details .festival-pass").count(), 1);
      return { deepLink: true };
    });
  }

  if (group === "orbs") {
    for (const theme of ["dark", "light"]) {
      await run(
        `orbs ${theme}`,
        { reducedMotion: "reduce", deviceScaleFactor: 3 },
        async (page) => {
          await page.route("**/__orb-preview", (route) =>
            route.fulfill({
              contentType: "text/html",
              body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/styles.css?direct"></head><body style="margin:0;padding:32px"><main id="fixture"></main></body></html>',
            }),
          );
          await page.goto(base + "/__orb-preview");
          await page.evaluate(async () => {
            const refresh = (await import("/@react-refresh")).default;
            refresh.injectIntoGlobalHook(window);
            window.$RefreshReg$ = () => {};
            window.$RefreshSig$ = () => (type) => type;
            window.__vite_plugin_react_preamble_installed__ = true;
            (await import("/scripts/loading-orbs-fixture.jsx")).mountFixture();
          });
          await page.evaluate((theme) => {
            document.body.style.background = theme === "light" ? "#f5f2ed" : "#0d0d0f";
            document.body.style.color = theme === "light" ? "#101216" : "#f5f2ed";
            window.__orbRender({ theme });
          }, theme);
          await page.locator('[data-loading-orb="64"] canvas').waitFor();
          const stage = await page.locator(".loading-orb-stage").boundingBox();
          assert.ok(stage.width >= 112 && stage.height >= 112, "Loading area is not enlarged");
          const canvas = page.locator('[data-loading-orb="64"] canvas');
          const image = await canvas.evaluate((node) => node.toDataURL());
          assert.equal(
            await canvas.evaluate((node) => node.width),
            128,
            "Orb canvas DPR cap changed",
          );
          await page.waitForTimeout(200);
          assert.equal(
            await canvas.evaluate((node) => node.toDataURL()),
            image,
            "Reduced-motion orb is not static",
          );
          await screenshot(page, `orb-${theme}.png`);
          await page.evaluate(() => window.__orbRender({ pending: false }));
          await page.locator("[data-loading-orb]").waitFor({ state: "detached" });
          await page.evaluate(() =>
            window.__orbRender({ pending: false, error: "Connection unavailable. Please retry." }),
          );
          await page.getByRole("alert").waitFor();
          assert.equal(await page.locator("[data-loading-orb]").count(), 0);
          await fits(page);
          return { enlarged: true, pendingEnds: true, reducedMotion: true, theme };
        },
      );
    }
  }
  await fs.writeFile(new URL(`${group}-results.json`, output), JSON.stringify(evidence, null, 2));
  console.log(
    `${group.toUpperCase() === "ORBS" ? "ORB" : group.toUpperCase()} REFINEMENT VERIFIED (${evidence.length} cases)`,
  );
} finally {
  await browser.close();
}
