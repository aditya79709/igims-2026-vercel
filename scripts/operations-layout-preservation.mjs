import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

const edited = new Set([
  "src/components/admin/operations-workspace.css",
  "src/components/admin/AdminOverviewAnalytics.tsx",
  "src/components/admin/staff-manager.css",
  "src/components/admin/StaffManager.tsx",
  "src/components/admin/AccountManager.tsx",
  "src/components/admin/message-presentation.ts",
  "src/components/admin/local-operations-fixtures.ts",
  "src/routes/cerebrexia-ops.tsx",
]);
const files = [];
for (const root of ["src", "public", "supabase"])
  for (const file of await readdir(root, { recursive: true, withFileTypes: true }))
    if (file.isFile()) {
      const name = `${file.parentPath}/${file.name}`;
      if (!edited.has(name)) files.push(name);
    }
files.push("package.json", "package-lock.json", "vercel.json");
files.sort();
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
const expected = "fe2ca071c0c98790af76d9ab1a1d00b1dceec22f907b73060acc3690f0957846";
assert.equal(files.length, 704);
assert.equal(hash.copy().digest("hex"), expected, "Non-workspace source or assets changed");
hash.update("deliberate changed-input control");
assert.throws(() => assert.equal(hash.digest("hex"), expected));
console.log("OPERATIONS LAYOUT PRESERVATION VERIFIED");
