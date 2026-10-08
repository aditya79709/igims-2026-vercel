import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
const base = "http://127.0.0.1:8083";
const folder = new URL("../artifacts/pass-redesign/", import.meta.url);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const checks = [];
try {
  for (const width of [360, 390, 768, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base + "/profile?preview=tickets");
    await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
      `wallet overflow ${width}`,
    );
    const png = await page.locator(".festival-pass-qr-button img").getAttribute("src");
    assert.ok(png.startsWith("data:image/png;base64,"));
    if (width === 390)
      await writeFile(new URL("profile-qr.png", folder), Buffer.from(png.split(",")[1], "base64"));
    await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).click();
    await page.getByRole("dialog").waitFor();
    const dialog = await page.getByRole("dialog").boundingBox();
    assert.ok(dialog.x >= 0 && dialog.x + dialog.width <= width + 1);
    await page.keyboard.press("Escape");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PDF", exact: true }).click();
    const pdf = await download;
    assert.equal(await pdf.failure(), null);
    await pdf.saveAs(fileURLToPath(new URL(`profile-${width}.pdf`, folder)));
    await page.getByRole("button", { name: /Individual Events.*Awaiting confirmation/ }).click();
    await page.getByText("QR locked until confirmation", { exact: true }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Download PDF", exact: true }).isDisabled(),
      true,
    );
    assert.equal(await page.locator(".festival-pass-qr-button").count(), 0);
    await page.getByRole("button", { name: /Delegate Pass \+ Events.*CRB26-DEMO01/ }).click();
    await page.getByRole("button", { name: "Enlarge entry QR", exact: true }).waitFor();
    await page
      .locator(".festival-pass")
      .screenshot({ path: fileURLToPath(new URL(`pass-${width}.png`, folder)) });
    await page.getByRole("button", { name: "Preview confirmation animation" }).click();
    await page.getByRole("dialog").waitFor();
    await page.getByRole("dialog").waitFor({ state: "hidden", timeout: 7000 });
    assert.equal(
      await page.locator(".festival-pass-qr-button img").getAttribute("src"),
      png,
      "QR must not rotate on celebration",
    );
    await page.goto(base + "/team/scanner");
    await page.getByRole("heading", { name: "Ready at the gate." }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Start scanner", exact: true }).count(),
      0,
      "anonymous users cannot access scanner controls",
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
      `scanner overflow ${width}`,
    );
    assert.deepEqual(errors, [], `browser runtime errors ${width}`);
    checks.push({
      width,
      qrEnlarge: true,
      pdfDownload: true,
      pendingLocked: true,
      celebration: true,
      anonymousScannerDenied: true,
      overflow: false,
      runtimeErrors: errors,
    });
    await context.close();
  }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 950 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(base + "/");
  await page.locator(".liquid-navigation").waitFor();
  assert.ok(
    (
      await page
        .locator(".site-navbar-dock")
        .evaluate((node) => getComputedStyle(node).backdropFilter)
    ).includes("22px"),
  );
  await page.screenshot({ path: fileURLToPath(new URL("glass-desktop.png", folder)) });
  await page.evaluate(() => window.scrollTo(0, 800));
  await page.locator(".liquid-navigation.is-scrolled").waitFor();
  await page.screenshot({ path: fileURLToPath(new URL("glass-scrolled.png", folder)) });
  await context.close();
  await writeFile(new URL("browser-checks.json", folder), JSON.stringify(checks, null, 2));
  console.log(
    "PASS: 360/390/768/1440px: QR dialog, PDF, pending lock, celebration, anonymous scanner denial, no overflow/runtime errors. Glass navigation active by default.",
  );
} finally {
  await browser.close();
}
