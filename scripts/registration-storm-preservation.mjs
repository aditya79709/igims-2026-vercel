import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import postcss from "postcss";

// Includes all approved local homepage-opening work as the pre-edit baseline.
const edited = new Set([
  "src/components/registration/RegistrationBatArrival.tsx",
  "src/components/registration/RegistrationWeather.tsx",
  "src/components/motion/festival-cinematics.css",
  "src/components/motion/registration-storm-timeline.ts",
]);
const files = (await readdir("src", { recursive: true, withFileTypes: true }))
  .filter((file) => file.isFile())
  .map((file) => `${file.parentPath}/${file.name}`)
  .filter((file) => !edited.has(file))
  .sort();
files.push("package.json", "package-lock.json", "vercel.json");
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
const expected = "e503fd10d5692275dc221dc86f19b3930d93acfc066c0393891511c6b5255a1d";
assert.equal(files.length, 651);
assert.equal(hash.copy().digest("hex"), expected, "Non-registration source changed");
hash.update("deliberate changed-input control");
assert.throws(() => assert.equal(hash.digest("hex"), expected));

// The shared cinematic stylesheet also contains homepage rules. Check their
// selectors, conditions and declaration values independently of formatting.
const css = postcss.parse(await readFile("src/components/motion/festival-cinematics.css", "utf8"));
const kept = [];
css.walkRules((rule) => {
  const parents = [];
  let parent = rule.parent;
  let registration = rule.selector.includes("bat-welcome");
  while (parent && parent.type !== "root") {
    parents.unshift([parent.name, parent.params]);
    if (parent.name === "keyframes" && /^(cinema-welcome-|cinema-storm-)/.test(parent.params))
      registration = true;
    parent = parent.parent;
  }
  if (!registration)
    kept.push([
      parents,
      rule.selector,
      rule.nodes
        .filter((node) => node.type === "decl")
        .map((node) => [node.prop, node.value, node.important || false]),
    ]);
});
assert.equal(kept.length, 41);
assert.equal(
  createHash("sha256").update(JSON.stringify(kept)).digest("hex"),
  "995530080bc5e9b5464eb4bae2b586fdb2af2d2c239d9a99cb175000dc08d5d8",
  "Non-registration cinematic styles changed",
);
console.log("REGISTRATION STORM PRESERVATION VERIFIED");
