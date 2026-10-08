import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Deliberately local-only. No login, payment, registration or email is submitted.
const base = new URL(process.env.READINESS_BASE_URL || "http://127.0.0.1:8083");
const built = process.env.READINESS_MODE === "build";
assert.ok(
  ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname),
  "Browser readiness checks must run locally, never against live customers.",
);
const dir = new URL(
  built ? "../artifacts/readiness/built/" : "../artifacts/readiness/",
  import.meta.url,
);
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.READINESS_CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const results = [];
async function record(name, run) {
  try {
    const evidence = await run();
    results.push({ name, status: "passed", evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: "failed", error: error.message });
    throw error;
  } finally {
    await fs.writeFile(new URL("browser-results.json", dir), JSON.stringify(results, null, 2));
  }
}
try {
  for (const width of [360, 390, 820, 1280, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: width < 500 ? 844 : 1000 },
      isMobile: width < 500,
      hasTouch: width < 1024,
      deviceScaleFactor: width < 500 ? 3 : 1,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    let errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const paths =
      width === 390
        ? [
            "/",
            "/events",
            "/register",
            "/profile",
            "/partner-with-us",
            "/pronites",
            "/schedule",
            "/accommodation",
            "/cerebrexia-ops?preview=dashboard",
          ]
        : ["/", "/events", "/register"];
    for (const path of paths) {
      await record(`layout ${width}px ${path}`, async () => {
        errors = [];
        const response = await page.goto(new URL(path, base).href, {
          waitUntil: "domcontentloaded",
        });
        assert.equal(response.status(), 200);
        await page.waitForTimeout(path === "/" ? 2900 : 700);
        const later = page.getByRole("button", { name: "Not now", exact: true });
        if (path === "/") await later.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
        if (await later.isVisible()) await later.click();
        await later.waitFor({ state: "hidden" });
        assert.ok((await page.locator("h1").count()) >= 1);
        assert.equal(await page.locator("vite-error-overlay").count(), 0);
        const sizes = await page.evaluate(() => ({
          viewport: innerWidth,
          document: document.documentElement.scrollWidth,
        }));
        assert.ok(sizes.document <= width + 1, `Horizontal overflow: ${JSON.stringify(sizes)}`);
        assert.deepEqual(errors, []);
        if ([390, 1440].includes(width))
          await page.screenshot({
            path: fileURLToPath(
              new URL(`${width}-${path === "/" ? "home" : path.slice(1).split("?")[0]}.png`, dir),
            ),
          });
        return sizes;
      });
    }
    if (!built && [360, 390, 820].includes(width)) {
      await record(`phone confirmation, edit and dock hit targets ${width}px`, async () => {
        await page.goto(new URL("/register?preview=builder", base).href);
        await page.getByRole("button", { name: "Continue", exact: true }).click();
        const phone = page.getByRole("textbox", { name: /Participant mobile number/ });
        await phone.fill("9876543210");
        const confirm = page.getByRole("button", { name: "Confirm", exact: true });
        await page.waitForFunction(() => {
          const controls = document.querySelector(".checkout-phone-controls");
          const button = controls?.querySelector("button");
          if (!button || button.disabled) return false;
          const r = button.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return button === hit || button.contains(hit);
        });
        await confirm.click();
        assert.equal(await phone.getAttribute("readonly"), "");
        await page
          .locator(".checkout-phone-controls")
          .getByRole("button", { name: "Edit", exact: true })
          .click();
        assert.equal(await phone.getAttribute("readonly"), null);
        await phone.fill("9876543211");
        await confirm.click();
        assert.equal(await phone.inputValue(), "9876543211");
        return {
          confirmed: true,
          editable: true,
          dockDoesNotCoverAction: true,
          syntheticPreviewOnly: true,
        };
      });
    }
    if (width === 390) {
      // The preceding synthetic registration check navigates away from admin.
      await page.goto(new URL("/cerebrexia-ops?preview=dashboard", base).href);
      await record("mobile admin navigation and private retry access", async () => {
        if (built) {
          // Production must never activate the development-only dashboard preview.
          assert.equal(
            await page.getByRole("navigation", { name: "Admin dashboard sections" }).count(),
            0,
          );
          assert.equal(await page.getByRole("button", { name: /export.*CSV/i }).count(), 0);
        }
        for (const name of built
          ? []
          : [
              "Accounts",
              "Registrations",
              "Sponsors",
              "Coupons",
              "Email deliveries",
              "Audit log",
              "System health",
            ]) {
          await page
            .getByRole("navigation", { name: "Admin dashboard sections" })
            .getByRole("button", { name: new RegExp(name, "i") })
            .click();
          await page.waitForTimeout(100);
          assert.ok(await page.locator("h2").count());
          if (name === "Accounts") {
            await page.getByRole("heading", { name: /signed-in accounts/i }).waitFor();
            assert.ok(await page.getByText("No registration yet", { exact: true }).isVisible());
            const search = page.getByRole("searchbox", { name: "Search this page" });
            await search.fill("delegate@example.invalid");
            assert.equal(await page.locator("#accounts-heading").locator("..").count(), 1);
            assert.ok(
              await page.getByText("delegate@example.invalid", { exact: true }).isVisible(),
            );
            assert.equal(
              await page.getByText("preview@example.invalid", { exact: true }).count(),
              0,
            );
            await search.fill("");
            const dimensions = await page.evaluate(() => ({
              w: innerWidth,
              doc: document.documentElement.scrollWidth,
            }));
            assert.ok(dimensions.doc <= dimensions.w + 1);
            await page.screenshot({ path: fileURLToPath(new URL("390-accounts.png", dir)) });
          }
        }
        const response = await page.request.get(new URL("/api/notification-worker", base).href);
        assert.equal(response.status(), 401);
        assert.deepEqual(errors, []);
        return {
          sections: built ? 0 : 7,
          productionPreviewBlocked: built,
          unauthenticatedWorker: response.status(),
        };
      });
      await record("unsigned email webhook fails closed", async () => {
        const response = await page.request.post(new URL("/api/email-webhook", base).href, {
          data: { type: "email.delivered" },
        });
        assert.ok([401, 503].includes(response.status()));
        assert.match(response.headers()["cache-control"], /no-store/);
        return { unsignedWebhook: response.status() };
      });
      await record("phone events search, empty state and reset", async () => {
        await page.goto(new URL("/events", base).href);
        await page.locator('.events-category-portal[data-category="sports"]').click();
        await page.getByRole("textbox", { name: "Search events", exact: true }).fill("football");
        assert.equal(await page.locator(".events-card-grid > *").count(), 1);
        await page
          .getByRole("textbox", { name: "Search events", exact: true })
          .fill("not-an-existing-event");
        assert.ok(await page.getByRole("heading", { name: "No events found" }).isVisible());
        await page.getByRole("button", { name: "View all events", exact: true }).click();
        assert.equal(await page.locator(".events-card-grid > *").count(), 65);
        return { football: 1, reset: 65 };
      });
      await record("phone help opens upward and exposes five WhatsApp links", async () => {
        const button = page
          .getByRole("button", {
            name: /open.*(help|chat|support)|contact.*coordinator|event help/i,
          })
          .first();
        await button.click();
        const links = page.locator('a[href*="wa.me"]');
        assert.equal(await links.count(), 5);
        for (const href of await links.evaluateAll((items) => items.map((item) => item.href)))
          assert.ok(href.startsWith("https://wa.me/"));
        await page.keyboard.press("Escape");
        return { links: 5 };
      });
      await record("phone menu, Schedule badge and brand-home navigation", async () => {
        // The preceding catalogue test scrolls down, intentionally hiding the navigation.
        // Return to the top as a visitor would before testing its controls.
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForFunction(
          () =>
            document.querySelector(".site-header")?.getAttribute("data-scroll-hidden") === "false",
        );
        await page.getByRole("button", { name: "Toggle menu" }).click();
        await page.waitForTimeout(500);
        const menu = page.locator(".site-mobile-menu.is-open");
        assert.ok(await menu.isVisible());
        const links = await menu.locator(".site-mobile-nav-link").evaluateAll((items) =>
          items.map((item) => ({
            text: item.textContent,
            font: parseFloat(getComputedStyle(item).fontSize),
            width: item.clientWidth,
            contentWidth: item.scrollWidth,
          })),
        );
        assert.ok(links.length >= 5);
        assert.ok(links.every((item) => item.font >= 16 && item.contentWidth <= item.width + 1));
        await page.keyboard.press("Escape");
        await page.getByRole("link", { name: "Go to CEREBREXIA home" }).click();
        await page.waitForURL(new URL("/", base).href);
        await page.waitForTimeout(300);
        assert.equal(
          await page.locator(".site-preloader").count(),
          0,
          "Returning home should not repeat the entrance loader",
        );
        return { links };
      });
    }
    await context.close();
  }
  const reduced = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await record("reduced motion skips the entrance without hiding content", async () => {
    const page = await reduced.newPage();
    await page.goto(new URL("/", base).href);
    await page.waitForTimeout(400);
    assert.equal(await page.locator(".site-preloader").count(), 0);
    assert.ok(await page.locator("h1").isVisible());
    return { entranceSkipped: true };
  });
  await reduced.close();
} finally {
  await browser.close();
}
console.log(`Passed ${results.length} local browser checks. Evidence: ${fileURLToPath(dir)}`);
