import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextNavigationScroll, type NavigationScrollState } from "../src/lib/navigation-scroll.ts";

test("navigation hides down, reveals up, and ignores small reversals", () => {
  let state: NavigationScrollState = { anchor: 0, hidden: false, scrolled: false };
  const move = (y: number) => (state = nextNavigationScroll(state, y, 2000));
  assert.equal(move(90).hidden, false);
  assert.equal(move(350).hidden, true);
  assert.equal(move(354).hidden, true);
  assert.equal(move(345).hidden, true);
  assert.equal(move(338).hidden, false);
  assert.equal(move(344).hidden, false);
  assert.equal(move(365).hidden, true);
  assert.equal(move(90).hidden, false);
  assert.equal(move(-30).hidden, false);
  assert.equal(state.anchor, 0);
  assert.equal(move(2150).hidden, true);
  assert.equal(state.anchor, 2000);
  assert.equal(move(2000).hidden, true, "bottom bounce must not reveal the navigation");
  assert.equal(move(1980).hidden, false);
});
test("short pages and restored scroll positions begin visible", () => {
  const restored = { anchor: 600, hidden: false, scrolled: true };
  assert.equal(nextNavigationScroll(restored, 600, 2000).hidden, false);
  assert.equal(nextNavigationScroll(restored, 10, 0).hidden, false);
  assert.equal(nextNavigationScroll({ ...restored, hidden: true }, 600, 2000).hidden, true);
  assert.equal(nextNavigationScroll({ ...restored, hidden: true }, 0, 2000).hidden, false);
});

test("fixed navigation retains the existing scrolled-glass hysteresis", () => {
  let state: NavigationScrollState = { anchor: 0, hidden: false, scrolled: false };
  const move = (y: number) => (state = nextNavigationScroll(state, y, 2000));
  assert.equal(move(65).scrolled, true);
  assert.equal(move(48).scrolled, true);
  assert.equal(move(32).scrolled, false);
  assert.equal(move(48).scrolled, false);
});

test("navbar animates its position while preserving keyboard access", () => {
  const css = readFileSync("src/components/site/liquid-navigation.css", "utf8");
  assert.match(css, /\[data-scroll-hidden=["']true["']\]/);
  assert.match(css, /transition: translate 240ms/);
  assert.match(css, /:has\(:focus-visible\).*translate: none !important/);
});
