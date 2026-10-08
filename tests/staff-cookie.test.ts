import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as crypto from "node:crypto";
import { H3Event, setCookie, deleteCookie } from "h3";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import * as rollout from "../src/lib/staff-rollout.server.ts";

test("real H3 cookie serialization: team sign-out expires production __Host- cookie safely", async () => {
  const source = (await readFile(new URL("../src/lib/staff-security.server.ts", import.meta.url), "utf8"))
    .replaceAll("import.meta.env.DEV", "false");
  const code = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 } }).outputText;
  for (const mode of ["production", "development"]) {
    const event = new H3Event(new Request("https://example.vercel.app/team/scanner"));
    const adapters = {
      "node:crypto": crypto,
      "@/lib/pass-url": { PASS_ORIGIN: "https://www.cognitoresources.in.net" },
      "@/lib/staff-rollout.server": rollout,
      "@tanstack/react-start/server": {
        setCookie: (name, value, options) => setCookie(event, name, value, options),
        deleteCookie: (name, options) => deleteCookie(event, name, options),
      },
    };
    const exports: Record<string, any> = {};
    new Function("exports", "require", "process", code)(exports, (id: string) => {
      assert.ok(id in adapters); return adapters[id];
    }, { env: { NODE_ENV: mode } });
    exports.setStaffCookie("a".repeat(64));
    assert.doesNotThrow(() => exports.clearStaffCookie());
    const cookies = event.res.headers.getSetCookie();
    assert.equal(cookies.length, 1);
    assert.match(cookies[0], /Max-Age=0/);
    assert.match(cookies[0], /Path=\/; HttpOnly/);
    assert.match(cookies[0], /SameSite=Strict/i);
    if (mode === "production") {
      assert.match(cookies[0], /^__Host-cerebrexia-staff=;/);
      assert.match(cookies[0], /; Secure/);
    }
  }
});
