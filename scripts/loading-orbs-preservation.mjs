import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

// Snapshot taken before the integration. Deliberately excludes only the approved UI.
const changedUi = new Set([
  "src/components/ui/loading-orb.tsx",
  "src/components/site/Preloader.tsx",
  "src/components/site/RegistrationForm.tsx",
  "src/components/site/Sponsors.tsx",
  "src/components/auth/GoogleSignInCard.tsx",
  "src/components/auth/ProfileCompletionDialog.tsx",
  "src/components/auth/DelegatePassCard.tsx",
  "src/components/auth/StaffPassVerification.tsx",
  "src/components/auth/GroupPassRoster.tsx",
  "src/components/admin/AdminPagination.tsx",
  "src/components/admin/StaffManager.tsx",
  "src/components/admin/GroupRosterReview.tsx",
  "src/components/admin/SponsorManager.tsx",
  "src/routes/profile.tsx",
  "src/routes/auth.callback.tsx",
  "src/routes/team.scanner.tsx",
  "src/routes/cerebrexia-ops.tsx",
]);
const files = (await readdir("src", { recursive: true, withFileTypes: true }))
  .filter((file) => file.isFile())
  .map((file) => `${file.parentPath}/${file.name}`)
  .filter((file) => !changedUi.has(file))
  .sort();
files.push("public/media/cerebrexia-avatar-awakening-trimmed-1080p.mp4");
const hash = createHash("sha256");
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
const expected = "e6a2fc308a1b678b3e8d6293b7ab31e59f3d24ff0310d662fa1f52b3a7b725d1";
assert.equal(files.length, 628, "Unexpected non-loading source addition/removal");
assert.equal(hash.copy().digest("hex"), expected, "Non-loading source changed");
// Positive control: the same digest assertion must reject changed input.
hash.update("deliberate negative control");
assert.throws(() => assert.equal(hash.digest("hex"), expected));
console.log(`Loading UI preservation verified (${files.length} files)`);
