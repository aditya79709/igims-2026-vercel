import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { safeAuthReturnPath } from "../src/lib/auth-return-path.ts";

test("old scanner bookmarks redirect privately to the same-site team route", async () => {
  const source = await readFile(new URL("../src/server.ts", import.meta.url), "utf8");
  const code = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  const entry = new Function("require", "exports", "process", code + "\nreturn exports.default;")(
    (name: string) => name === "node:crypto" ? { randomUUID } : {},
    {}, { env: { NODE_ENV: "production" } },
  );
  for (const method of ["GET", "HEAD"]) for (const suffix of ["", "/", "?next=https%3A%2F%2Fexample.com"]) {
    const response = await entry.fetch(new Request("https://www.cognitoresources.in.net/staff/scanner" + suffix, { method }));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("Location"), "/team/scanner" + (suffix.startsWith("?") ? suffix : ""));
    assert.match(response.headers.get("Cache-Control"), /private, no-store/);
    assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
    assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
    assert.match(response.headers.get("Permissions-Policy"), /camera=\(\)/);
  }
});

test("auth return paths support team scanner and safely canonicalise older links", () => {
  const origin = "https://www.cognitoresources.in.net";
  assert.equal(safeAuthReturnPath("/team/scanner", origin), "/team/scanner");
  assert.equal(safeAuthReturnPath("/staff/scanner?source=pass", origin), "/team/scanner?source=pass");
  for (const value of ["//example.com/team/scanner", "/team/scanner/evil", "https://example.com/team/scanner", "/team%5cscanner"]) {
    assert.equal(safeAuthReturnPath(value, origin), "/profile");
  }
});

test("client-side legacy redirect preserves queries and separates the fragment", async () => {
  const source = await readFile(new URL("../src/routes/staff.scanner.tsx", import.meta.url), "utf8");
  const code = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  const route = new Function("require", "exports", code + "\nreturn exports.Route;")(
    () => ({ createFileRoute: () => (options: unknown) => options, redirect: (options: unknown) => options }), {},
  );
  assert.throws(() => route.beforeLoad({ location: { searchStr: "?source=pass", hash: "scanner" } }),
    (result: any) => result.href === "/team/scanner?source=pass#scanner" && result.statusCode === 308);
});
