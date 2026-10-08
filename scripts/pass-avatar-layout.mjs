import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const output = new URL("../artifacts/pass-redesign/avatar-fix/", import.meta.url);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const results = [];
try {
  for (const width of [320, 360, 390, 600, 768, 820, 1024, 1280, 1440, 1920, 2560]) {
    const page = await browser.newPage({ viewport: { width, height: 1050 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:8083/profile?preview=tickets");
    await page.locator(".festival-pass-qr-button img").waitFor();

    // Check both the delegate and events-only heading against the actual halo bounds.
    for (const variant of ["delegate", "events-only"]) {
      if (variant === "events-only") {
        await page.getByRole("button", { name: /PASS 1 Individual Events/i }).click();
        await page.locator(".festival-pass[data-status='pending']").waitFor();
      }
      const geometry = await page.locator(".festival-pass-art").evaluate((art) => {
        const rect = (element) => {
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        };
        const crest = art.querySelector(".festival-pass-crest");
        const box = crest.getBoundingClientRect();
        const halo = getComputedStyle(crest, "::before");
        const left = box.left + parseFloat(halo.left);
        const top = box.top + parseFloat(halo.top);
        return {
          art: rect(art),
          crest: rect(crest),
          text: rect(art.firstElementChild),
          image: rect(crest.querySelector("img")),
          halo: {
            left,
            top,
            right: left + parseFloat(halo.width),
            bottom: top + parseFloat(halo.height),
          },
          squareError: Math.abs(box.width - box.height),
          loaded: crest.querySelector("img").naturalWidth > 0,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      for (const name of ["crest", "halo", "image"]) {
        const box = geometry[name];
        assert.ok(
          box.left >= geometry.art.left - 1 &&
            box.right <= geometry.art.right + 1 &&
            box.top >= geometry.art.top - 1 &&
            box.bottom <= geometry.art.bottom + 1,
          `${width}px ${variant}: ${name} must stay inside artwork, not cross ticket dividers`,
        );
        assert.ok(
          box.left >= geometry.text.right - 1,
          `${width}px ${variant}: ${name} must not overlap the text column`,
        );
      }
      assert.ok(geometry.squareError < 1, `${width}px: avatar frame must remain square`);
      assert.ok(geometry.loaded, `${width}px: avatar must be loaded`);
      assert.equal(geometry.overflow, false, `${width}px: page must not overflow horizontally`);
      if ([390, 820, 1440].includes(width)) {
        await page.locator(".festival-pass-art").screenshot({
          path: fileURLToPath(new URL(`avatar-${width}-${variant}.png`, output)),
        });
      }
      results.push({ width, variant, result: "avatar, circle and text contained without overlap" });
    }
    assert.deepEqual(errors, []);
    console.log(`PASS avatar containment ${width}px (delegate and events-only)`);
    await page.close();
  }
} finally {
  await fs.writeFile(new URL("checks.json", output), JSON.stringify(results, null, 2));
  await browser.close();
}
