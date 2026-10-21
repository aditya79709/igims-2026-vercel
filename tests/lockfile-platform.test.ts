import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("lockfile retains WASM runtime peers needed by clean cross-platform installs", () => {
  const { packages } = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const peers = packages["node_modules/@napi-rs/wasm-runtime"].peerDependencies;
  for (const name of ["@emnapi/core", "@emnapi/runtime"]) {
    assert.ok(peers[name], `${name} remains a required WASM runtime peer`);
    const entry = packages[`node_modules/${name}`];
    assert.ok(entry?.version, `${name} is missing from the lockfile`);
    assert.ok(entry.integrity, `${name} must retain its registry integrity`);
  }
});
