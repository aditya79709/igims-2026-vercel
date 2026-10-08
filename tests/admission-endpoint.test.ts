import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";
import { canonicalPassUrl, parsePassQr, PASS_ORIGIN } from "../src/lib/pass-url.ts";

test("actual check-in handler: session, origin, configuration, bounds, safe response and private headers", async () => {
  const text = await readFile(
    new URL("../src/lib/admission.functions.ts", import.meta.url),
    "utf8",
  );
  const compiled = transpileModule(text.replaceAll("import.meta.env.DEV", "false"), {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  let authenticated = false,
    validSession = true,
    origin = PASS_ORIGIN,
    calls = 0;
  let dbResult: unknown = {
    result: "accepted",
    details: {
      fullName: "Synthetic Person",
      delegateId: "CRB26-ABC123",
      college: "Synthetic College",
      eventName: "Day 1",
      checkedInAt: new Date().toISOString(),
      gate: "Gate A",
      selectedEvents: [{ name: "Abhinay" }],
      delegatePassIncluded: true,
    },
  };
  const env = { STAFF_CHECKIN_ENABLED: "true" };
  const userId = randomUUID();
  const token = randomUUID();
  let args: Record<string, unknown> = {};
  let headers = new Headers();
  const adapters: Record<string, unknown> = {
    "@tanstack/react-start": {
      createServerFn: ({ method }: { method: string }) => {
        assert.ok(method === "POST" || method === "GET");
        let validator: z.ZodType | undefined;
        const chain = {
          middleware: () => chain,
          validator: (value: z.ZodType) => {
            validator = value;
            return chain;
          },
          handler:
            (handler: (value: unknown) => Promise<unknown>) => async (input: { data: unknown }) => {
              if (!authenticated) throw new Error("Unauthorized: Sign in is required.");
              return handler({
                data: validator?.parse(input?.data),
                context: {
                  userId,
                  supabase: {
                    auth: {
                      getUser: async () => ({
                        data: { user: validSession ? { id: userId } : null },
                        error: validSession ? null : new Error("expired"),
                      }),
                    },
                  },
                },
              });
            },
        };
        return chain;
      },
    },
    "@tanstack/react-start/server": {
      getRequest: () =>
        new Request(PASS_ORIGIN + "/_serverFn/test", {
          method: "POST",
          headers: origin ? { origin } : {},
        }),
      setResponseHeaders: (value: Headers) => (headers = value),
    },
    "@/integrations/supabase/auth-middleware": { requireSupabaseAuth: {} },
    "@/lib/pass-url": { parsePassQr, PASS_ORIGIN },
    "node:crypto": { createHash },
    zod: { z },
    "@/integrations/supabase/client.server": {
      supabaseAdmin: {
        rpc: async (_fn: string, params: Record<string, unknown>) => {
          calls++;
          args = params;
          return { data: dbResult, error: null };
        },
      },
    },
  };
  const output: Record<string, unknown> = {};
  new Function("require", "exports", "process", compiled)(
    (name: string) => {
      if (!(name in adapters)) throw new Error("Unexpected module " + name);
      return adapters[name];
    },
    output,
    { env },
  );
  const call = output.checkInAdmission as (value: {
    data: { qr: string; eventKey: string; gate: string };
  }) => Promise<{ result: string; details?: { selectedEvents: string[] } }>;
  const scannerAccess = output.getScannerAccess as () => Promise<{
    assignments: unknown[];
    enabled: boolean;
  }>;
  const request = {
    data: { qr: canonicalPassUrl(token), eventKey: "day:2026-12-18", gate: "Gate A" },
  };
  await assert.rejects(call(request), /Unauthorized/);
  await assert.rejects(scannerAccess(), /Unauthorized/);
  assert.equal(calls, 0);
  authenticated = true;
  origin = "https://evil.example";
  assert.equal((await call(request)).result, "unauthorized");
  assert.equal(calls, 0);
  origin = "";
  assert.equal((await call(request)).result, "unauthorized");
  origin = PASS_ORIGIN;
  env.STAFF_CHECKIN_ENABLED = "false";
  assert.equal((await call(request)).result, "disabled");
  assert.deepEqual(await scannerAccess(), { assignments: [], enabled: false });
  assert.equal(calls, 0);
  env.STAFF_CHECKIN_ENABLED = "true";
  validSession = false;
  assert.equal((await call(request)).result, "unauthorized");
  assert.equal(calls, 0);
  validSession = true;
  await assert.rejects(call({ data: { ...request.data, qr: "x".repeat(257) } }));
  assert.equal(calls, 0);
  const accepted = await call(request);
  assert.equal(accepted.result, "accepted");
  assert.deepEqual(accepted.details?.selectedEvents, ["Abhinay"]);
  assert.equal(args.p_staff, userId);
  assert.equal(args.p_token, token);
  assert.match(String(args.p_hash), /^[a-f0-9]{64}$/);
  assert.equal(headers.get("Referrer-Policy"), "no-referrer");
  assert.match(headers.get("Cache-Control") ?? "", /no-store/);
  dbResult = { result: "unauthorized", details: { secret: "not allowed" } };
  assert.deepEqual(await call(request), { result: "unauthorized" });
  dbResult = { result: "accepted", details: { bad: "shape" } };
  assert.equal((await call(request)).result, "server_error");
});

test("scanner camera exception is scoped; pass and staff URLs are not cached or indexed", async () => {
  const source = await readFile(new URL("../src/server.ts", import.meta.url), "utf8");
  const compiled = transpileModule(source, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  const factory = new Function(
    "require",
    "exports",
    "process",
    compiled + "\nreturn withSecurityHeaders;",
  );
  const secure = factory(
    (name: string) => (name === "node:crypto" ? { randomUUID } : {}),
    {},
    { env: { NODE_ENV: "test" } },
  ) as (request: Request, response: Response) => Response;
  for (const path of [
    "/",
    "/register",
    "/profile",
    "/staff/scanner",
    "/staff/scanner/evil",
    "/team/scanner",
    "/team/scanner/evil",
    "/pass/" + randomUUID(),
  ]) {
    const result = secure(new Request(PASS_ORIGIN + path), new Response("test"));
    assert.equal(
      result.headers.get("Permissions-Policy")?.includes("camera=(self)"),
      path === "/team/scanner",
    );
    if (path.startsWith("/staff/") || path.startsWith("/team/") || path.startsWith("/pass/")) {
      assert.match(result.headers.get("Cache-Control") ?? "", /no-store/);
      assert.equal(result.headers.get("Referrer-Policy"), "no-referrer");
      assert.match(result.headers.get("X-Robots-Tag") ?? "", /noindex/);
    }
  }
});
