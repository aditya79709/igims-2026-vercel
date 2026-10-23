import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const base = "http://127.0.0.1:8083";
const dir = new URL("../artifacts/pass-redesign/", import.meta.url);
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const results = [];
try {
  for (const width of [320, 390, 820, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: width < 500 ? 844 : 1050 },
      isMobile: width < 500,
      hasTouch: width < 1024,
      deviceScaleFactor: width < 500 ? 2 : 1,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/profile?preview=tickets");
    await page.locator(".festival-pass-qr-button img").waitFor();
    await page
      .locator(".festival-pass")
      .screenshot({ path: fileURLToPath(new URL(`pass-${width}.png`, dir)) });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "overflow " + width,
    );
    const qrSrc = await page.locator(".festival-pass-qr-button img").getAttribute("src");
    if (width === 390)
      await fs.writeFile(new URL("screen-qr.png", dir), Buffer.from(qrSrc.split(",")[1], "base64"));
    await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).click();
    await page.locator(".festival-qr-full").waitFor();
    assert.equal(await page.locator(".festival-qr-full").getAttribute("src"), qrSrc);
    await page
      .locator(".festival-qr-dialog")
      .screenshot({ path: fileURLToPath(new URL(`qr-${width}.png`, dir)) });
    if (width === 390) {
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download QR image" }).click();
      await (await downloadPromise).saveAs(fileURLToPath(new URL("download-qr.png", dir)));
    }
    await page.keyboard.press("Escape");
    if (width === 390) {
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download PDF", exact: true }).click();
      await (await downloadPromise).saveAs(fileURLToPath(new URL("CEREBREXIA-demo-pass.pdf", dir)));
      // Exercise the desktop clipboard fallback; native OS sheets are not available headlessly.
      await page.evaluate(() =>
        Object.defineProperty(navigator, "share", { configurable: true, value: undefined }),
      );
      await page.bringToFront();
      await page.getByRole("button", { name: "Share pass", exact: true }).click();
      await page.getByText("Secure pass link copied.", { exact: true }).waitFor();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        base + "/pass/f6ff99e0-e610-4466-961d-91bc9d49da60",
      );
    }
    await page.getByRole("button", { name: /PASS 1 Individual Events/i }).click();
    assert.equal(await page.locator(".festival-pass-qr-button").count(), 0);
    assert.equal(
      await page.getByRole("button", { name: "Download PDF", exact: true }).isDisabled(),
      true,
    );
    await page.getByRole("button", { name: "Preview confirmation animation", exact: true }).click();
    await page.locator(".pass-celebration").waitFor();
    await page.waitForTimeout(900);
    await page
      .locator(".pass-celebration")
      .screenshot({ path: fileURLToPath(new URL(`celebration-${width}.png`, dir)) });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.locator(".pass-celebration").waitFor({ state: "hidden", timeout: 6000 });
    await page.goto(base + "/pass/00000000-0000-4000-8000-000000000000");
    await page.getByRole("button", { name: "Staff: verify details" }).click();
    await page
      .locator(".scan-login, .scan-error")
      .first()
      .waitFor()
      .catch(async (error) => {
        console.log(await page.locator(".scan-staff-panel").innerText());
        console.log(errors);
        throw error;
      });
    assert.equal(await page.locator(".scan-private-details").count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({
      width,
      pass: "layout, QR enlargement, PDF controls, pending lock, animation, unauthorised scan guard",
    });
    console.log("PASS " + width + "px");
    await context.close();
  }
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(base + "/profile?preview=tickets");
  await page.getByRole("button", { name: "Preview confirmation animation" }).click();
  assert.equal(
    await page
      .locator(".pass-celebration-crest")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.getByRole("button", { name: "Open My Pass" }).click();
  await page.locator(".pass-celebration").waitFor({ state: "hidden" });
  results.push({ reducedMotion: "passed", manualContinue: "passed" });
  await context.close();
} finally {
  await fs.writeFile(new URL("checks.json", dir), JSON.stringify(results, null, 2));
  await browser.close();
}
