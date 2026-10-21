import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { openingBootstrap } from "../src/components/motion/opening-bootstrap.ts";

function boot({
  path = "/",
  hash = "",
  seen = false,
  reduced = false,
  storageBlocked = false,
} = {}) {
  const root = { dataset: {} as Record<string, string> };
  let failOpen = () => {};
  vm.runInNewContext(openingBootstrap, {
    location: { pathname: path, hash, search: "" },
    document: { documentElement: root },
    matchMedia: () => ({ matches: reduced }),
    sessionStorage: {
      getItem: () => {
        if (storageBlocked) throw new Error("blocked");
        return seen ? "1" : null;
      },
    },
    URLSearchParams,
    setTimeout: (callback: () => void) => {
      failOpen = callback;
    },
  });
  return { root, failOpen };
}

test("first paint is covered only for eligible homepage visits", () => {
  assert.equal(boot().root.dataset.openingBoot, "pending");
  assert.equal(boot({ storageBlocked: true }).root.dataset.openingBoot, "pending");
  for (const options of [{ seen: true }, { reduced: true }, { hash: "#events-preview" }])
    assert.equal(boot(options).root.dataset.openingBoot, "skip");
  assert.equal(boot({ path: "/events" }).root.dataset.openingBoot, undefined);
});

test("failed hydration opens the page; an owned or finished intro is not reset", () => {
  const { root, failOpen } = boot();
  failOpen();
  assert.equal(root.dataset.openingBoot, "expired");
  for (const phase of ["playing", "ready"]) {
    root.dataset.openingBoot = phase;
    failOpen();
    assert.equal(root.dataset.openingBoot, phase);
  }
});
