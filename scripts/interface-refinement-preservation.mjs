import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

// Pre-change snapshot; only the requested presentation files are excluded.
const edited = new Set([
  "src/components/site/Preloader.tsx",
  "src/components/motion/opening-scene.ts",
  "src/components/motion/opening-scene.css",
  "src/routes/profile.tsx",
  "src/components/auth/DelegatePassCard.tsx",
  "src/components/auth/pass-wallet.css",
  "src/components/ui/loading-orb.tsx",
  "src/components/ui/loading-orb.css",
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
const expected = "46e6ed84c079db8cc5a9f4a1974966a923a2d7d9433c88941a80e6bd01fd3a9e";
assert.equal(files.length, 641, "Unrelated source addition/removal");
assert.equal(hash.copy().digest("hex"), expected, "Unrelated source/assets/backend changed");
hash.update("deliberate changed-input control");
assert.throws(() => assert.equal(hash.digest("hex"), expected));
console.log(`INTERFACE PRESERVATION VERIFIED (${files.length} files)`);
