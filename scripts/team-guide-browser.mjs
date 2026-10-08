// Read-only manual/UI checks. Never logs in, scans a pass or changes production data.
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const base = process.argv[2] || "http://127.0.0.1:8083";
const local = new URL(base).hostname === "127.0.0.1";
const artifacts = await mkdtemp(join(tmpdir(), "cerebrexia-guide-browser-"));
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const checks = [];
try {
  for (const width of [360, 390, 820, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const routes = local
      ? ["/cerebrexia-ops?preview=dashboard&section=team", "/team/scanner"]
      : ["/team/scanner"];
    for (const route of routes) {
      await page.goto(base + route);
      await page.waitForLoadState("networkidle");
      const trigger = page.getByRole("button", { name: "Entry guide", exact: true });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Team & Entry guide", exact: true });
      await dialog.waitFor();
      await dialog.locator("summary").filter({ hasText: "Understand all-events access" }).click();
      assert.match(await dialog.innerText(), /one scan never uses the whole pass/);
      const reader = dialog.locator(".entry-guide-reader");
      if (await reader.evaluate((e) => e.scrollWidth > e.clientWidth + 1)) {
        console.log(
          await reader.evaluate((e) => ({
            width: e.clientWidth,
            scroll: e.scrollWidth,
            overflow: [...e.querySelectorAll("*")]
              .filter((t) => t.scrollWidth > t.clientWidth + 2)
              .map((t) => ({
                tag: t.tagName,
                cls: t.className,
                width: t.clientWidth,
                scroll: t.scrollWidth,
                text: t.textContent.slice(0, 80),
              }))
              .slice(0, 10),
          })),
        );
        await page.screenshot({ path: join(artifacts, "overflow.png") });
        console.log(artifacts);
      }
      assert.equal(await reader.evaluate((e) => e.scrollWidth > e.clientWidth + 1), false);
      const box = await dialog.boundingBox();
      assert.ok(
        box &&
          box.x >= 0 &&
          box.x + box.width <= width + 1 &&
          box.y >= 0 &&
          box.y + box.height <= 901,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      await dialog.locator("summary").filter({ hasText: "Scan with confidence" }).click();
      assert.match(await dialog.innerText(), /Other purchased entries are independent/);
      const dl = await Promise.all([
        page.waitForEvent("download"),
        dialog.getByRole("link", { name: "Download PDF", exact: true }).click(),
      ]);
      // Vercel's Content-Disposition can override the download attribute's casing.
      assert.equal(dl[0].suggestedFilename().toLowerCase(), "cerebrexia-team-entry-guide.pdf");
      assert.equal(await dl[0].failure(), null);
      assert.equal(
        await dialog.getByRole("link", { name: "Open PDF", exact: true }).getAttribute("target"),
        "_blank",
      );
      await reader.evaluate((e) => {
        e.scrollTop = 0;
      });
      await page.screenshot({
        path: join(artifacts, `${route.includes("ops") ? "admin" : "scanner"}-${width}.png`),
      });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.classList.contains("entry-guide-trigger"), null, { timeout: 3000 });
      assert.equal(await trigger.evaluate((e) => document.activeElement === e), true);
      checks.push(`${route}: ${width}px, open/read/download/close/focus/overflow passed`);
    }
    assert.deepEqual(errors, []);
    const pdf = await context.request.get(base + "/guides/cerebrexia-team-entry-guide.pdf");
    assert.equal(pdf.status(), 200);
    assert.match(pdf.headers()["content-type"], /application\/pdf/);
    assert.equal((await pdf.body()).subarray(0, 5).toString(), "%PDF-");
    if (!local) {
      await page.goto(base + "/cerebrexia-ops?preview=dashboard&section=team");
      assert.equal(
        await page.locator("section.staff-manager").count(),
        0,
        "Production preview must not bypass admin login",
      );
      assert.doesNotMatch(await page.locator("body").innerText(), /Demo · Main gate team/);
    }
    await context.close();
  }
  await writeFile(join(artifacts, "checks.json"), JSON.stringify(checks, null, 2));
  console.log(
    `PASS: ${checks.length} guide viewport/route checks; PDF download, keyboard close and responsive layout. Evidence: ${artifacts}`,
  );
} finally {
  await browser.close();
}
