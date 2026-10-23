import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
const base = process.env.NAVIGATION_BASE_URL || "http://127.0.0.1:8084";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname), "Local checks only");
const folder = await mkdtemp(join(tmpdir(), "cerebrexia-navigation-scroll-"));
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const checks = [];
try {
  for (const width of [320, 390, 820, 1280, 1440]) {
    for (const motion of ["reduce", "no-preference"]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        reducedMotion: motion,
        isMobile: width < 600,
        hasTouch: width < 1000,
      });
      const page = await context.newPage(),
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base + "/events");
      await page.waitForLoadState("networkidle");
      const header = page.locator(".site-header");
      await header.waitFor();
      const hidden = async (value) =>
        page.waitForFunction(
          (expected) =>
            document.querySelector(".site-header")?.getAttribute("data-scroll-hidden") ===
            String(expected),
          value,
        );
      const scroll = async (y) => {
        await page.evaluate((value) => window.scrollTo({ top: value, behavior: "instant" }), y);
        // Two frames for the throttled scroll listener; transition completion checked separately.
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
        );
      };
      await hidden(false);
      const dock = header.locator(".site-navbar-dock");
      assert.ok(await dock.evaluate(el => el.getBoundingClientRect().height <= 66), "compact dock");
      await scroll(650);
      await hidden(true);
      await page.waitForFunction(
        () => document.querySelector(".site-header").getBoundingClientRect().bottom < 0,
      );
      await scroll(645);
      await hidden(true);
      await scroll(610);
      await hidden(false);
      await page.waitForFunction(
        () => document.querySelector(".site-header").getBoundingClientRect().top >= 0,
      );
      if (width === 390 && motion === "no-preference")
        await page.screenshot({ path: join(folder, "mobile-scroll-up.png") });
      if (width < 1280) {
        const toggle = page.locator(".site-menu-trigger");
        await toggle.click();
        assert.equal(await header.getAttribute("data-menu-open"), "true");
        await scroll(950);
        await hidden(false);
        assert.equal(
          await header.evaluate((el) => el.getBoundingClientRect().top >= 0),
          true,
          "open menu must stay onscreen",
        );
        await page.keyboard.press("Escape");
        assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      } else {
        await page.getByRole("button", { name: "Show Pronites sections", exact: true }).click();
        await scroll(950);
        await hidden(false);
        assert.ok(await header.evaluate(el => el.getBoundingClientRect().top >= 0));
        await page.keyboard.press("Escape");
      }
      await page.evaluate(() => document.activeElement?.blur());
      await scroll(0);
      await hidden(false);
      await scroll(650);
      await hidden(true);
      // A keyboard user can reach and reveal navigation even after it slides offscreen.
      await page.keyboard.press("Tab");
      await header.locator("a").first().focus();
      await page.waitForFunction(
        () => document.querySelector(".site-header").getBoundingClientRect().top >= 0,
      );
      await scroll(900);
      assert.equal(await header.evaluate((el) => el.getBoundingClientRect().top >= 0), true);
      await header.locator("a").first().click();
      await page.waitForURL(base + "/");
      await hidden(false);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      if (motion === "reduce")
        assert.equal(await header.evaluate((el) => getComputedStyle(el).transitionDuration), "0s");
      assert.deepEqual(errors, []);
      checks.push({
        width,
        motion,
        hidesDown: true,
        returnsUp: true,
        jitterIgnored: true,
        openMenuPinned: width < 1280,
        keyboardVisible: true,
        homeLink: true,
        overflow: false,
      });
      console.log(`PASS navbar ${width}px / ${motion}`);
      await context.close();
    }
  }
  await writeFile(join(folder, "checks.json"), JSON.stringify(checks, null, 2));
  console.log(
    "PASS: scroll-aware navbar at 320/390/820/1280/1440px, with normal/reduced motion, open-menu safety, keyboard access, home navigation and no overflow/runtime errors. " +
      folder,
  );
} finally {
  await browser.close();
}
