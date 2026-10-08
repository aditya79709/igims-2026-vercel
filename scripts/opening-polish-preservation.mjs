import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

// Current local baseline, including the previously prepared My Pass changes.
const edited = new Set([
  "src/components/site/Preloader.tsx",
  "src/components/motion/opening-scene.ts",
  "src/components/motion/opening-scene.css",
]);
const files = (await readdir("src", { recursive: true, withFileTypes: true }))
  .filter((file) => file.isFile())
  .map((file) => `${file.parentPath}/${file.name}`)
  .filter((file) => !edited.has(file))
  .sort();
files.push(
  "public/media/cerebrexia-avatar-awakening-trimmed-1080p.mp4",
  "package.json",
  "package-lock.json",
  "vercel.json",
);
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
const expected = "c3e07e1512e6a602e71c9f1ac636f6febb669f8099dd258edb896809ed1a13cd";
assert.equal(files.length, 645, "Unexpected non-opening source addition/removal");
assert.equal(hash.copy().digest("hex"), expected, "Non-opening source changed");
hash.update("deliberate changed-input control");
assert.throws(() => assert.equal(hash.digest("hex"), expected));
console.log(`OPENING POLISH PRESERVATION VERIFIED (${files.length} files)`);
