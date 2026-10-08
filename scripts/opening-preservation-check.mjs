import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

const opening = new Set([
  "src/components/site/Preloader.tsx",
  "src/components/motion/opening-scene.ts",
  "src/components/motion/opening-scene.css",
]);
const files = (await readdir("src", { recursive: true, withFileTypes: true }))
  .filter((file) => file.isFile())
  .map((file) => `${file.parentPath}/${file.name}`)
  .filter((file) => !opening.has(file))
  .sort();
files.push(
  "public/media/cerebrexia-avatar-awakening-trimmed-1080p.mp4",
  "package.json",
  "package-lock.json",
);
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
assert.equal(files.length, 643);
assert.equal(
  hash.digest("hex"),
  "ad2f8d6c0a46155152769d05829482d849b47ff1c79df0d7f022086ab314d529",
);
console.log("Non-opening sources preserved");
