import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("homepage keeps its storm and portrait depth without bats, ropes or flight animations", () => {
  const scene = readFileSync("src/components/motion/GuardianScene.tsx", "utf8");
  const css = ["guardian-craft.css", "guardian-scene.css", "royal-home.css"]
    .map((file) => readFileSync(`src/components/motion/${file}`, "utf8"))
    .join("\n");
  assert.doesNotMatch(
    scene + css,
    /guardian-(?:bat|flock|roost|rope|cord)|guardian-flight|\.animate\(/,
  );
  assert.match(scene, /guardian-environment-image/);
  assert.match(scene, /useGuardianDepth\(heroRef, running\)/);
  assert.match(css, /scene-cloud-y/);
  assert.match(css, /scene-portrait-y/);
});
