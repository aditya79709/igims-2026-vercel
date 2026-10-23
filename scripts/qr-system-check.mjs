// Local-only verification. No deployment or production database commands.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2];
assert.ok(
  ["database", "browser", "regression"].includes(mode),
  "Choose database, browser or regression",
);
const output = join(root, "output/qr-verification");
await mkdir(output, { recursive: true });
async function run(name, args, command = process.execPath) {
  const file = join(output, name + ".log");
  const log = createWriteStream(file);
  const child = spawn(command, args, {
    cwd: root,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  await new Promise((resolve) => log.end(resolve));
  if (code !== 0) {
    console.error((await readFile(file, "utf8")).slice(-7000));
    throw new Error(`${name} failed (${code}). Full log: ${file}`);
  }
  console.log(`PASS ${name}: ${file}`);
}
const test = (files) => ["--test", "--test-reporter=tap", "--experimental-strip-types", ...files];
if (mode === "database") {
  assert.ok(
    process.env.ADMISSION_PG_RUNTIME,
    "Set ADMISSION_PG_RUNTIME to the isolated local Postgres tools directory.",
  );
  await run(
    "database-rules",
    test([
      "tests/admission-dates.test.ts",
      "tests/admission.test.ts",
      "tests/staff-access.test.ts",
      "tests/staff-endpoint.test.ts",
    ]),
  );
  await run("database-concurrency", ["scripts/admission-concurrency.mjs"]);
} else if (mode === "browser") {
  await run("browser", ["scripts/qr-system-browser.mjs"]);
} else {
  await run("types", ["node_modules/typescript/bin/tsc", "--noEmit"]);
  await run("tests", ["test"], "npm");
  await run("build", ["run", "build"], "npm");
  await run("client-secrets", ["scripts/check-client-secrets.mjs"]);
  const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const baseline = "b8f4022241525cb9b9c09f3c0a1bb6e5ef2837cd";
  git(["merge-base", "--is-ancestor", baseline, "HEAD"]);
  const allowed = new Set([
    "package.json",
    "package-lock.json",
    "scripts/admission-concurrency.mjs",
    "scripts/pass-design-browser.mjs",
    "scripts/verify-pass-qr.swift",
    "scripts/qr-system-check.mjs",
    "scripts/qr-system-browser.mjs",
    "scripts/navigation-scroll-browser.mjs",
    "src/components/site/Navbar.tsx",
    "src/components/site/liquid-navigation.css",
    "src/lib/navigation-scroll.ts",
    "tests/navigation-scroll.test.ts",
    "src/components/admin/StaffManager.tsx",
    "src/components/admin/staff-manager.css",
    "src/components/auth/DelegatePassCard.tsx",
    "src/components/auth/PassAdmissionDays.tsx",
    "src/components/auth/festival-pass.css",
    "src/components/auth/local-pass-preview.css",
    "src/components/auth/staff-scanner.css",
    "src/components/team/EntryGuide.tsx",
    "src/lib/admission.functions.ts",
    "src/lib/admission-days.ts",
    "src/lib/pass-admission.functions.ts",
    "src/lib/staff-db.server.ts",
    "src/lib/staff-types.ts",
    "src/lib/staff.functions.ts",
    "src/routes/profile.tsx",
    "src/routes/team.scanner.tsx",
    "tests/admission.test.ts",
    "tests/admission-dates.test.ts",
    "tests/staff-access.test.ts",
    "tests/staff-endpoint.test.ts",
    "tests/pass-qr-design.test.ts",
    "supabase/migrations/20261022191755_daily_admission_qr.sql",
  ]);
  const changed = [
    ...git(["diff", "--name-only", baseline]).split("\n"),
    ...git(["ls-files", "--others", "--exclude-standard"]).split("\n"),
  ].filter(Boolean);
  assert.deepEqual(
    changed.filter((file) => !allowed.has(file)),
    [],
    "Unreviewed files changed.",
  );
  git(["diff", "--check"]);
  const previousPackage = JSON.parse(git(["show", baseline + ":package.json"]));
  previousPackage.overrides.dompurify = "3.4.17";
  assert.deepEqual(JSON.parse(await readFile(join(root, "package.json"), "utf8")), previousPackage);
  const previousLock = JSON.parse(git(["show", baseline + ":package-lock.json"]));
  Object.assign(previousLock.packages["node_modules/dompurify"], {
    version: "3.4.17",
    resolved: "https://registry.npmjs.org/dompurify/-/dompurify-3.4.17.tgz",
    integrity: "sha512-B/pSlYVHQ58kqISD/yDjuJ1yfzI34m1gF4lAod2bwSRhiN4K5Cl3H8Af7hqB2PmTL911tdEudnnXn5FnhRoz0w==",
  });
  assert.deepEqual(JSON.parse(await readFile(join(root, "package-lock.json"), "utf8")), previousLock);
  console.log(
    `SOURCE PRESERVED: ${changed.length} scoped QR/navigation/security-patch files; homepage, glass material, payments, auth and old migrations unchanged.`,
  );
}
console.log(`QR ${mode.toUpperCase()} VERIFIED`);
