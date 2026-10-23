import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";
import { parsePassQr } from "../src/lib/pass-url.ts";
import * as staffTypes from "../src/lib/staff-types.ts";
import * as admissionDays from "../src/lib/admission-days.ts";
import * as groupTypes from "../src/lib/group-roster-types.ts";
import { testTeamAllowed, testGroupAllowed } from "../src/lib/staff-rollout.server.ts";

test("actual staff endpoints: admin isolation, origin, bounded payloads, safe QR output and group ownership", async () => {
  let admin = false,
    customer = false,
    freshCustomer = true,
    origin = true,
    cookie: string | null = null;
  let calls = 0,
    privateHeaders = 0;
  let args: Record<string, unknown> = {},
    result: unknown = null;
  const owner = randomUUID();
  const env: Record<string, string> = {
    STAFF_CHECKIN_ENABLED: "true",
    STAFF_GROUP_PASSES_ENABLED: "true",
  };
  const digest = (s: string) => createHash("sha256").update(s).digest("hex");
  const adapters: Record<string, unknown> = {
    "@tanstack/react-start": {
      createServerFn: () => {
        let validator: z.ZodType | undefined,
          auth = false;
        const chain = {
          middleware: () => {
            auth = true;
            return chain;
          },
          validator: (v: z.ZodType) => {
            validator = v;
            return chain;
          },
          handler:
            (fn: (args: unknown) => Promise<unknown>) => async (input?: { data?: unknown }) => {
              if (auth && !customer) throw new Error("Unauthenticated");
              return fn({
                data: validator?.parse(input?.data),
                context: {
                  userId: owner,
                  supabase: {
                    auth: {
                      getUser: async () => ({
                        data: { user: freshCustomer ? { id: owner } : null },
                        error: null,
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
    zod: { z },
    "@/lib/pass-url": { parsePassQr },
    "@/lib/staff-types": staffTypes,
    "@/lib/admission-days": admissionDays,
    "./group-roster-types": groupTypes,
    "@/data/eventCatalogue": { eventCatalogue: [{ id: "synthetic", name: "Synthetic Event" }] },
    "@/integrations/supabase/auth-middleware": { requireSupabaseAuth: {} },
  };
  const security = {
    staffPrivateHeaders: () => privateHeaders++,
    trustedStaffMutation: () => origin,
    staffCookieHash: () => cookie,
    tokenDigest: digest,
    staffFingerprint: digest,
  };
  const database = {
    staffDb: {
      rpc: async (fn: string, params: Record<string, unknown>) => {
        calls++;
        args = params;
        return { data: fn === "consume_staff_attempt" ? true : result, error: null };
      },
    },
  };
  const auth = {
    requireAdminSession: async () => (admin ? { data: { sessionId: "test-admin" } } : null),
  };
  for (const prefix of ["@/lib/", "./"]) {
    adapters[prefix + "staff-security.server"] = security;
    adapters[prefix + "staff-db.server"] = database;
    adapters[prefix + "admin-session.server"] = auth;
    adapters[prefix + "staff-rollout.server"] = {
      testTeamAllowed: (username: string | undefined) => testTeamAllowed(username, env),
      testGroupAllowed: (delegateId: string) => testGroupAllowed(delegateId, env),
    };
  }
  adapters["@/lib/staff-password.server"] = {
    makeStaffPassword: () => "SyntheticPasswordOnly",
    hashStaffPassword: async () => "synthetic-hash",
  };
  adapters["@/lib/staff-session.server"] = {
    staffIdentity: async () => null,
    signInStaff: async () => ({ ok: false }),
    signOutStaff: async () => {},
  };
  const load = async (file: string) => {
    const code = transpileModule(
      await readFile(new URL("../src/lib/" + file, import.meta.url), "utf8"),
      { compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 } },
    ).outputText;
    const exports: Record<string, any> = {};
    new Function("exports", "require", "process", code)(
      exports,
      (id: string) => {
        if (!(id in adapters)) throw new Error("Missing test adapter " + id);
        return adapters[id];
      },
      { env },
    );
    return exports;
  };
  const staff = await load("staff.functions.ts"),
    group = await load("group-roster.functions.ts");
  const passDays = await load("pass-admission.functions.ts");
  const dayRequest = { data: { delegateId: "CRB26-ABC123" } };
  await assert.rejects(passDays.getPassAdmissionDays(dayRequest), /Unauthenticated/);
  const create = { action: "create", username: "volunteer", displayName: "Test Volunteer" };
  await assert.rejects(staff.manageStaff({ data: create }), /Admin sign-in/);
  cookie = digest("staff-cookie"); // Staff cookie must not unlock administration.
  await assert.rejects(staff.getStaffAdminPage({ data: { page: 1, query: "" } }), /Admin sign-in/);
  await assert.rejects(staff.getStaffScanLogs({ data: { page: 1, event: "" } }), /Admin sign-in/);
  assert.equal(calls, 0);
  admin = true;
  origin = false;
  await assert.rejects(staff.manageStaff({ data: create }), /Request rejected/);
  await assert.rejects(
    staff.loginStaff({ data: { username: "volunteer", password: "wrong" } }),
    /rejected/,
  );
  assert.equal(calls, 0);
  origin = true;
  result = randomUUID();
  const created = await staff.manageStaff({ data: create });
  assert.equal(created.password, "SyntheticPasswordOnly");
  assert.equal(created.hash, undefined);
  const bulk = { action: "assign_scope", id: randomUUID(), scope: "all", gate: " Main Gate " };
  admin = false;
  await assert.rejects(staff.manageStaff({ data: bulk }), /Admin sign-in/);
  admin = true;
  origin = false;
  await assert.rejects(staff.manageStaff({ data: bulk }), /Request rejected/);
  origin = true;
  await staff.manageStaff({ data: bulk });
  assert.equal(args.p_action, "assign_scope");
  assert.equal((args.p_values as any).gate, "Main Gate");
  assert.deepEqual(
    (args.p_values as any).assignments.map((e: any) => e.eventKey),
    ["day:2026-12-18", "day:2026-12-19", "day:2026-12-20", "event:synthetic"],
  );
  await staff.manageStaff({ data: { ...bulk, scope: "all_days" } });
  assert.equal((args.p_values as any).assignments.length, 3);
  await staff.manageStaff({ data: { ...bulk, scope: "all_events" } });
  assert.deepEqual(
    (args.p_values as any).assignments.map((e: any) => e.eventKey),
    ["event:synthetic"],
  );
  await assert.rejects(staff.manageStaff({ data: { ...bulk, assignments: [{ eventKey: "*" }] } }));
  await assert.rejects(staff.manageStaff({ data: { ...bulk, scope: "*" } }));
  await assert.rejects(
    staff.manageStaff({
      data: { action: "assign", id: randomUUID(), eventKey: "event:forged", gate: "A" },
    }),
    /published event/,
  );
  const scan = { qr: randomUUID(), eventKey: "day:2026-12-18", gate: "Gate A" };
  await assert.rejects(staff.scanStaffPass({ data: { ...scan, qr: "x".repeat(257) } }));
  origin = false;
  assert.deepEqual(await staff.scanStaffPass({ data: scan }), { result: "unauthorized" });
  origin = true;
  env.STAFF_CHECKIN_ENABLED = "false";
  assert.deepEqual(await staff.scanStaffPass({ data: scan }), { result: "disabled" });
  env.STAFF_CHECKIN_ENABLED = "true";
  result = { result: "revoked", details: { fullName: "Must not leak" } };
  assert.deepEqual(await staff.scanStaffPass({ data: scan }), { result: "revoked" });
  assert.equal(args.p_token, scan.qr);
  assert.equal(args.p_session_hash, cookie);
  const callsBeforeTestMode = calls;
  env.STAFF_CHECKIN_TEST_MODE = "true";
  env.STAFF_CHECKIN_TEST_USERNAME = "cerebrexia-test";
  assert.deepEqual(await staff.scanStaffPass({ data: scan }), { result: "unauthorized" });
  assert.equal(calls, callsBeforeTestMode, "wrong team identity must not reach the admission RPC");
  await assert.rejects(
    group.getAdminGroupRoster({ data: { delegateId: "CRB26-ABC123" } }),
    /designated test booking/,
  );
  assert.equal(calls, callsBeforeTestMode, "non-test booking must not reach the group RPC");
  delete env.STAFF_CHECKIN_TEST_MODE;
  const key = { delegateId: "CRB26-ABC123" };
  admin = false;
  await assert.rejects(group.getAdminGroupRoster({ data: key }), /Admin sign-in/);
  await assert.rejects(group.getMyGroupRoster({ data: key }), /Unauthenticated/);
  customer = true;
  result = null;
  await passDays.getPassAdmissionDays(dayRequest);
  assert.equal(args.p_owner, owner);
  assert.equal(args.p_delegate, dayRequest.data.delegateId);
  await assert.rejects(passDays.getPassAdmissionDays({ data: { ...dayRequest.data, owner: randomUUID() } }));
  const readsBeforeExpired = calls;
  freshCustomer = false;
  await assert.rejects(passDays.getPassAdmissionDays(dayRequest), /sign in again/);
  assert.equal(calls, readsBeforeExpired);
  freshCustomer = true;
  result = { serverNow: "2026-12-18T06:30:00Z", days: [{ date: "2026-12-18", status: "checked_in", checkedInAt: "2026-12-18T06:00:00Z", gate: "Gate 1" }] };
  assert.deepEqual(await passDays.getPassAdmissionDays(dayRequest), result);
  result = { ...result as object, days: [{ date: "2026-12-23", status: "available" }] };
  await assert.rejects(passDays.getPassAdmissionDays(dayRequest));
  admin = true;
  result = { total: 0, accepted: 0, records: [] };
  const filterStaff = randomUUID();
  await staff.getStaffScanLogs({ data: { page: 1, event: "", date: "2026-12-18", gate: "Gate 2", staff: filterStaff, query: "Test" } });
  assert.deepEqual(args, { p_page: 1, p_event: "", p_date: "2026-12-18", p_gate: "Gate 2", p_staff: filterStaff, p_query: "Test" });
  await assert.rejects(staff.getStaffScanLogs({ data: { page: 1, event: "", date: "2026-02-31" } }));
  admin = false;
  result = null;
  await group.getMyGroupRoster({ data: key });
  assert.equal(args.p_owner, owner);
  await assert.rejects(group.getMyGroupRoster({ data: { ...key, owner: randomUUID() } }));
  const roster = {
    ...key,
    version: 0,
    members: [
      { fullName: "One Person", college: "College" },
      { fullName: "Two Person", college: "College" },
    ],
  };
  freshCustomer = false;
  await assert.rejects(group.saveMyGroupRoster({ data: roster }), /sign in again/);
  freshCustomer = true;
  origin = false;
  await assert.rejects(group.saveMyGroupRoster({ data: roster }), /rejected/);
  assert.ok(privateHeaders > 10);
});
