import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = "http://127.0.0.1:8083";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
const output = "output/playwright/operations-layout";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
const sections = [
  "Overview",
  "Accounts",
  "Registrations",
  "Team & Entry",
  "Sponsors",
  "Coupons",
  "Website messages",
  "Email deliveries",
  "Audit log",
  "System health",
];

async function fit(page, label) {
  const failures = await page.evaluate(() => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth + 1)
      issues.push(`page ${document.documentElement.scrollWidth} > ${innerWidth}`);
    const root = document.querySelector(".ops-workspace-content");
    for (const node of root.querySelectorAll("h2,h3,button,input,select,textarea,.ops-kpi")) {
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height || node.closest(".ops-registration-table,.ops-data-scroll"))
        continue;
      if (box.left < -1 || box.right > innerWidth + 1)
        issues.push(
          `${node.tagName}: ${node.textContent?.trim().slice(0, 65)} [${box.left}, ${box.right}]`,
        );
      if (node.matches("h2,h3,.ops-kpi") && node.scrollWidth > node.clientWidth + 1)
        issues.push(`clipped ${node.textContent?.trim().slice(0, 65)}`);
    }
    return issues;
  });
  assert.deepEqual(failures, [], label);
}

async function boundedDialog(page, label) {
  const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog")).last();
  await dialog.waitFor();
  const bounds = await dialog.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(
    bounds.x >= 0 &&
      bounds.y >= 0 &&
      bounds.x + bounds.width <= viewport.width + 1 &&
      bounds.y + bounds.height <= viewport.height + 1,
    `${label}: ${JSON.stringify(bounds)}`,
  );
  assert.ok(
    await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    `${label}: internal horizontal clipping`,
  );
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press(step < 6 ? "Tab" : "Shift+Tab");
    assert.ok(
      await dialog.evaluate((node) => node.contains(document.activeElement)),
      `${label}: keyboard focus escaped`,
    );
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
}

try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: width === 1366 ? "no-preference" : "reduce",
    });
    const errors = [];
    const mutations = [];
    const failedReads = [];
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) =>
      failedReads.push({
        path: new URL(request.url()).pathname,
        reason: request.failure()?.errorText,
      }),
    );
    await context.route("**/*", (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== "GET") mutations.push(`${request.method()} ${url.pathname}`);
      const localRead =
        url.origin === base &&
        request.method() === "GET" &&
        !/^\/(?:api|_server)\b/.test(url.pathname);
      const fontRead =
        ["fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname) &&
        request.method() === "GET";
      return localRead || fontRead ? route.continue() : route.abort();
    });
    try {
      await page.goto(`${base}/cerebrexia-ops?preview=dashboard&section=audit`, {
        waitUntil: "load",
      });
      await page.locator(".ops-section-navigation").waitFor();
      await page.evaluate(() => document.fonts.ready);
      // Wait for React hydration, not just server-rendered native controls.
      await page.waitForFunction(() => {
        const button = document.querySelector(
          '.ops-audit-record button[aria-label="Copy target ID"]',
        );
        return button && !button.disabled;
      });
      if (width === 320) {
        await page.evaluate(() => {
          const control = document.createElement("h3");
          control.id = "layout-positive-control";
          control.style.width = "200vw";
          control.textContent = "Deliberate layout-test overflow";
          document.querySelector(".ops-workspace-content").append(control);
        });
        await assert.rejects(() => fit(page, "deliberate overflow must be detected"));
        await page.locator("#layout-positive-control").evaluate((node) => node.remove());
      }
      for (const section of sections) {
        console.log(`Checking ${width}×${height}: ${section}`);
        const button = page
          .locator(".ops-section-navigation")
          .getByRole("button", { name: new RegExp(`^${section.replace(/[&]/g, "\\&")}(?:\\s|$)`) });
        await button.click();
        await page.waitForTimeout(80);
        assert.equal(await button.getAttribute("aria-current"), "page", section);
        await fit(page, `${width} ${section}`);
        if (section === "Overview") {
          await page.locator(".ops-revenue-panel .recharts-surface").waitFor();
          await page.getByText("View daily figures", { exact: true }).click();
          assert.equal(await page.locator(".ops-data-scroll tbody tr").count(), 30);
          await page.getByText("View daily figures", { exact: true }).click();
          await page.evaluate(() => scrollTo(0, 0));
          await page.waitForTimeout(200);
          if ([1280, 1366, 1440].includes(width)) {
            const geometry = await page.evaluate(() => {
              const cards = Array.from(document.querySelectorAll(".ops-kpi"));
              const grid = document.querySelector(".ops-workspace-grid").getBoundingClientRect();
              const reports = document.querySelector(".ops-report-grid").getBoundingClientRect();
              const toolbar = document
                .querySelector(".ops-workspace-header")
                .getBoundingClientRect();
              return {
                cardRows: new Set(cards.map((card) => Math.round(card.getBoundingClientRect().top)))
                  .size,
                gridTop: grid.top,
                reportsTop: reports.top,
                toolbarHeight: toolbar.height,
              };
            });
            assert.equal(geometry.cardRows, 1, `${width} four KPIs must share one row`);
            assert.ok(
              geometry.gridTop < 410,
              `${width} excessive introductory chrome: ${JSON.stringify(geometry)}`,
            );
            assert.ok(geometry.toolbarHeight < 100, `${width} toolbar is not compact`);
            assert.ok(
              geometry.reportsTop < height - 80,
              `${width} charts must start above the fold: ${JSON.stringify(geometry)}`,
            );
            await page.screenshot({ path: `${output}/laptop-${width}.png` });
          }
          if ([390, 1024, 1280, 1366, 1440].includes(width))
            await page.screenshot({ path: `${output}/overview-${width}.png`, fullPage: true });
          await page
            .locator(".ops-kpi-value")
            .first()
            .evaluate((node) => {
              node.textContent = "₹12,34,56,789";
            });
          await page
            .locator(".ops-nav-count")
            .first()
            .evaluate((node) => {
              node.textContent = "999999";
            });
          await fit(page, `${width} long amount`);
        }
        if (section === "Registrations") {
          const rows = page.locator(
            ".ops-registration-card:visible,.ops-registration-table tbody tr:visible",
          );
          assert.equal(await rows.count(), 3);
          if (width >= 1280) {
            const first = rows.first();
            const profile = first
              .locator("details")
              .filter({ has: page.getByText("View profile", { exact: true }) });
            const payment = first
              .locator("details")
              .filter({ has: page.getByText("Payment details", { exact: true }) });
            assert.equal(await profile.getAttribute("open"), null);
            assert.equal(await payment.getAttribute("open"), null);
            assert.ok(await first.getByText("₹1,199", { exact: true }).first().isVisible());
            const table = page.getByRole("region", { name: "Registration records table" });
            assert.ok(
              await table.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
              `${width} primary table must fit the laptop`,
            );
            assert.equal(await table.locator("thead th").count(), 6);
            await profile.locator("summary").click();
            await first
              .getByText("Synthetic layout example. Not an attendee or an admission pass.", {
                exact: false,
              })
              .waitFor();
            await payment.locator("summary").click();
            await first.getByText("pay_local_ui_preview", { exact: true }).waitFor();
            assert.equal(await first.getByText("₹1,199", { exact: true }).count(), 3);
            await profile.locator("summary").click();
            await payment.locator("summary").click();
            await page.screenshot({ path: `${output}/registrations-${width}.png` });
          }
          const search = page.getByRole("textbox", { name: "Search registrations" });
          await search.fill("CRB26-UI0002");
          await page.waitForTimeout(400);
          assert.equal(await rows.count(), 1);
          await search.fill("");
          const status = page.getByRole("combobox", { name: "Payment status", exact: true });
          await status.selectOption("paid");
          await page.waitForTimeout(400);
          assert.equal(await rows.count(), 1);
          await status.selectOption("all");
          await page.waitForTimeout(400);
          if (width < 1280) {
            await rows
              .nth(1)
              .locator("h3")
              .evaluate((node) => {
                node.textContent = "LongUnbrokenPreviewName".repeat(6);
              });
            await fit(page, `${width} unbroken participant name`);
          }
          await rows.nth(1).getByRole("button", { name: "Review / approve", exact: true }).click();
          await page
            .getByRole("dialog")
            .getByText(
              "Example Institute of Medical Sciences and Multidisciplinary Clinical Research",
              { exact: true },
            )
            .waitFor();
          if ([390, 1366].includes(width))
            await page.screenshot({ path: `${output}/registration-dialog-${width}.png` });
          await boundedDialog(page, `${width} registration detail`);
          await rows.nth(1).getByRole("button", { name: "Delete draft", exact: true }).click();
          await boundedDialog(page, `${width} delete draft`);
          if (width >= 1280) {
            const region = page.getByRole("region", { name: "Registration records table" });
            await region.focus();
            await page.keyboard.press("ArrowRight");
            await page.waitForTimeout(100);
            assert.ok(
              await region.evaluate(
                (node) => node.scrollWidth <= node.clientWidth || node.scrollLeft > 0,
              ),
            );
          }
        }
        if (section === "Team & Entry") {
          await page.getByRole("button", { name: "Create team login", exact: true }).click();
          await page
            .getByRole("textbox", { name: "Team member name" })
            .fill("LongPreviewName".repeat(6));
          await page
            .getByRole("textbox", { name: "Username", exact: true })
            .fill("preview".repeat(5));
          assert.ok(
            await page
              .getByRole("dialog")
              .getByRole("button", { name: "Create Team Login", exact: true })
              .isDisabled(),
          );
          if (width === 390) await page.screenshot({ path: `${output}/team-dialog-${width}.png` });
          await boundedDialog(page, `${width} team create`);
          for (const tab of ["Entry history", "Group review", "Team logins"]) {
            await page.getByRole("button", { name: tab, exact: true }).click();
            await fit(page, `${width} ${tab}`);
          }
        }
        if (section === "Website messages") {
          await page.getByText("Scheduled", { exact: true }).waitFor();
          await page.getByText("Expired", { exact: true }).waitFor();
          await page.getByRole("button", { name: "Show more messages", exact: true }).click();
          await page.getByRole("button", { name: "Show more messages", exact: true }).click();
          assert.equal(
            await page.getByRole("button", { name: "Show more messages", exact: true }).count(),
            0,
          );
          await page
            .getByText("Showing 14 of 14 recently loaded messages.", { exact: true })
            .waitFor();
          await fit(page, `${width} complete loaded message history`);
        }
      }
      assert.deepEqual(errors, [], `${width} runtime errors`);
      assert.deepEqual(mutations, [], `${width} attempted mutations`);
      results.push({
        width,
        height,
        sections: sections.length,
        dialogs: 3,
        filters: true,
        messageHistory: 14,
        errors,
      });
    } catch (error) {
      console.error(JSON.stringify({ width, height, errors, failedReads }));
      throw error;
    } finally {
      await context.close();
    }
  }
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log("OPERATIONS LAYOUT VERIFIED (9 screen sizes, 10 organiser sections)");
} finally {
  await browser.close();
}
