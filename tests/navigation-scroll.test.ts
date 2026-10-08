import test from "node:test";
import assert from "node:assert/strict";
import { nextNavigationScroll, type NavigationScrollState } from "../src/lib/navigation-scroll.ts";

test("navigation hides down, returns up and ignores jitter and elastic overscroll", () => {
  let state: NavigationScrollState = { anchor: 0, hidden: false, scrolled: false };
  const move = (y: number) => (state = nextNavigationScroll(state, y, 2000));
  assert.equal(move(90).hidden, false);
  assert.equal(move(350).hidden, true);
  assert.equal(move(354).hidden, true);
  assert.equal(move(345).hidden, true);
  assert.equal(move(338).hidden, false);
  assert.equal(move(359).hidden, false);
  assert.equal(move(365).hidden, true);
  assert.equal(move(90).hidden, false);
  assert.equal(move(-30).hidden, false);
  assert.equal(state.anchor, 0);
  assert.equal(move(2150).hidden, true);
  assert.equal(state.anchor, 2000);
  assert.equal(move(2000).hidden, true, "bounce back from bottom is not an upward gesture");
  assert.equal(move(1980).hidden, false);
});
test("short pages and restored scroll positions begin visible", () => {
  const restored = { anchor: 600, hidden: false, scrolled: true };
  assert.equal(nextNavigationScroll(restored, 600, 2000).hidden, false);
  assert.equal(nextNavigationScroll(restored, 10, 0).hidden, false);
});
