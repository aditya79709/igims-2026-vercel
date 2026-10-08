import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";

test("organiser logout revokes copied cookies and fails closed without authorised CAS", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/20260803060000_admin_password_recovery.sql", import.meta.url),
      "utf8",
    ),
  );
  const state = async () =>
    (
      await db.query<{ session_version: number }>(
        "select session_version from admin_security_state",
      )
    ).rows[0].session_version;
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(
      db.exec("update admin_security_state set session_version=session_version+1"),
      /permission denied/,
    );
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  const now = Date.now();
  const copiedCookie = {
    authenticated: true,
    credentialVersion: 1,
    sessionId: "synthetic-organiser-session",
    issuedAt: now,
    lastSeenAt: now,
  };
  type SessionData = Partial<typeof copiedCookie>;
  let clears = 0;
  const cookie = (data: SessionData) => ({
    data: structuredClone(data),
    clear: async function () {
      clears++;
      this.data = {};
    },
    update: async function (data: SessionData) {
      this.data = data;
    },
  });
  let session = cookie(copiedCookie),
    trusted = true,
    failUpdate = false;
  let beforeUpdate: (() => Promise<void>) | undefined;
  let updates = 0;
  const adapters: Record<string, unknown> = {
    zod: { z },
    "@tanstack/react-start": {
      createServerFn: () => {
        const chain = { validator: () => chain, handler: (fn: unknown) => fn };
        return chain;
      },
    },
    "@tanstack/react-start/server": {
      useSession: async () => session,
      getRequestHeader: (name: string) =>
        ({
          host: "www.cognitoresources.in.net",
          origin: trusted ? "https://www.cognitoresources.in.net" : "https://untrusted.invalid",
          "sec-fetch-site": "same-origin",
        })[name],
      setResponseHeaders: () => {},
    },
    "@/integrations/supabase/env.server": {
      serverSupabaseConfiguration: () => ({ missing: [] }),
    },
    "@/integrations/supabase/client.server": {
      supabaseAdmin: {
        from: (table: string) => {
          let values: { session_version: number } | undefined;
          const filters: Record<string, unknown> = {};
          const query = {
            select: () => query,
            insert: () => query,
            update: (data: { session_version: number }) => {
              values = data;
              return query;
            },
            eq: (column: string, value: unknown) => {
              filters[column] = value;
              return query;
            },
            single: async () => ({ data: {}, error: null }),
            maybeSingle: async () => {
              assert.equal(table, "admin_security_state");
              if (!values)
                return {
                  data: { password_hash: null, session_version: await state() },
                  error: null,
                };
              updates++;
              if (failUpdate) return { data: null, error: { code: "synthetic_unavailable" } };
              const race = beforeUpdate;
              beforeUpdate = undefined;
              await race?.();
              assert.equal(filters.singleton, true);
              assert.equal(typeof filters.session_version, "number");
              const result = await db.query(
                "update admin_security_state set session_version=$1 where singleton=$2 and session_version=$3 returning session_version",
                [values.session_version, filters.singleton, filters.session_version],
              );
              return { data: result.rows[0] ?? null, error: null };
            },
          };
          return query;
        },
      },
    },
  };
  const load = async (file: string) => {
    const code = transpileModule(
      await readFile(new URL("../src/lib/" + file, import.meta.url), "utf8"),
      { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 } },
    ).outputText;
    const exports: Record<string, () => Promise<unknown>> = {};
    new Function("exports", "require", "process", code)(
      exports,
      (name: string) => {
        if (!(name in adapters)) throw new Error("Unexpected test adapter " + name);
        return adapters[name];
      },
      { env: { NODE_ENV: "production", ADMIN_SESSION_SECRET: "synthetic-secret-".repeat(3) } },
    );
    return exports;
  };
  const auth = await load("admin-session.server.ts");
  adapters["@/lib/admin-session.server"] = auth;
  const admin = await load("admin.functions.ts");
  assert.ok(await auth.requireAdminSession());
  assert.deepEqual(await admin.logoutAdmin(), { ok: true });
  assert.equal(await state(), 2);
  assert.equal(session.data.authenticated, undefined);
  session = cookie(copiedCookie);
  assert.equal(await auth.requireAdminSession(), null); // A copied cookie cannot replay logout.

  session = cookie({ ...copiedCookie, credentialVersion: 2 });
  trusted = false;
  assert.deepEqual(await admin.logoutAdmin(), { ok: false });
  trusted = true;
  session = cookie({});
  assert.deepEqual(await admin.logoutAdmin(), { ok: false });
  assert.equal(updates, 1); // No unauthenticated or cross-origin version bump.

  session = cookie({ ...copiedCookie, credentialVersion: 2 });
  failUpdate = true;
  const beforeFailure = clears;
  await assert.rejects(admin.logoutAdmin(), /Sign out could not be confirmed/);
  assert.equal(clears, beforeFailure); // No successful clear-only fallback on database failure.
  assert.equal(await state(), 2);
  failUpdate = false;
  beforeUpdate = async () => {
    await db.exec("update admin_security_state set session_version=3");
  };
  await assert.rejects(admin.logoutAdmin(), /Sign out could not be confirmed/);
  assert.equal(clears, beforeFailure);
  assert.equal(await state(), 3); // A stale logout cannot overwrite another revocation/reset.
});
