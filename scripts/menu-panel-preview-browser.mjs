import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

// Local UI-only checks: no registration, authentication or payment submission.
const out = "artifacts/menu-panel-preview";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
try {
  for (const [width, height, route] of [
    [320, 640, "/register"],
    [390, 844, "/register"],
    [640, 900, "/register"],
    [820, 1000, "/register"],
    [1024, 768, "/register"],
    [820, 1000, "/"],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      sessionStorage.setItem("cerebrexia:entrance-seen", "1");
      sessionStorage.setItem("cerebrexia:opening-google-prompt-dismissed", "1");
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:8083${route}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Toggle menu" }).click();
    const menu = page.getByRole("dialog", { name: "Site navigation" });
    await menu.waitFor();
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".site-mobile-menu .animate-menu-row")].every(
        (el) => Number(getComputedStyle(el).opacity) === 1,
      ),
    );
    const evidence = await menu.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const links = [...el.querySelectorAll(".site-mobile-nav-link")];
      return {
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        overflow: el.scrollWidth > el.clientWidth + 1,
        locked: document.body.style.overflow === "hidden",
        labels: links.map((link) => {
          const s = getComputedStyle(link.children[1]);
          return { color: s.color, size: parseFloat(s.fontSize) };
        }),
        badgeFits: (() => {
          const badge = el.querySelector(".site-mobile-schedule-status");
          const b = badge.getBoundingClientRect();
          const p = badge.parentElement.getBoundingClientRect();
          return b.right <= p.right + 1 && badge.scrollWidth <= badge.clientWidth + 1;
        })(),
      };
    });
    assert.ok(evidence.left >= 0 && evidence.right <= width && evidence.bottom <= height);
    assert.ok(!evidence.overflow && evidence.locked && evidence.badgeFits);
    assert.equal(evidence.labels.length, 5);
    assert.ok(evidence.labels.every((l) => l.size >= 21 && l.color === "rgb(245, 242, 237)"));
    if ([390, 820].includes(width))
      await page.screenshot({ path: `${out}/${route === "/" ? "home" : "register"}-${width}.png` });
    await page.getByRole("button", { name: "Show Pronites sections" }).click();
    await page.locator("#mobile-pronites-menu").waitFor();
    assert.ok((await page.locator("#mobile-pronites-menu a").count()) >= 3);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => document.body.style.overflow), "");
    assert.equal(
      await page
        .getByRole("button", { name: "Toggle menu" })
        .evaluate((el) => el === document.activeElement),
      true,
    );
    assert.deepEqual(errors, []);
    results.push({ width, height, route, passed: true, evidence });
    console.log(`PASS menu ${route} ${width}x${height}`);
    await context.close();
  }
} finally {
  await writeFile(`${out}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
}
