import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextNavigationScroll, type NavigationScrollState } from "../src/lib/navigation-scroll.ts";

test("navigation stays visible scrolling down, up, through jitter and elastic overscroll", () => {
  let state: NavigationScrollState = { anchor: 0, hidden: false, scrolled: false };
  const move = (y: number) => (state = nextNavigationScroll(state, y, 2000));
  assert.equal(move(90).hidden, false);
  assert.equal(move(350).hidden, false);
  assert.equal(move(354).hidden, false);
  assert.equal(move(345).hidden, false);
  assert.equal(move(338).hidden, false);
  assert.equal(move(359).hidden, false);
  assert.equal(move(365).hidden, false);
  assert.equal(move(90).hidden, false);
  assert.equal(move(-30).hidden, false);
  assert.equal(state.anchor, 0);
  assert.equal(move(2150).hidden, false);
  assert.equal(state.anchor, 2000);
  assert.equal(move(2000).hidden, false, "bottom bounce must not hide the navigation");
  assert.equal(move(1980).hidden, false);
});
test("short pages and restored scroll positions begin visible", () => {
  const restored = { anchor: 600, hidden: false, scrolled: true };
  assert.equal(nextNavigationScroll(restored, 600, 2000).hidden, false);
  assert.equal(nextNavigationScroll(restored, 10, 0).hidden, false);
  assert.equal(nextNavigationScroll({ ...restored, hidden: true }, 600, 2000).hidden, false);
});

test("fixed navigation retains the existing scrolled-glass hysteresis", () => {
  let state: NavigationScrollState = { anchor: 0, hidden: false, scrolled: false };
  const move = (y: number) => (state = nextNavigationScroll(state, y, 2000));
  assert.equal(move(65).scrolled, true);
  assert.equal(move(48).scrolled, true);
  assert.equal(move(32).scrolled, false);
  assert.equal(move(48).scrolled, false);
});

test("navbar CSS has no scroll-away rule", () => {
  const css = readFileSync("src/components/site/liquid-navigation.css", "utf8");
  assert.doesNotMatch(css, /\[data-scroll-hidden=["']true["']\]/);
});
