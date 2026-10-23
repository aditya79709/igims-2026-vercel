import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parsePassQr } from "@/lib/pass-url";
import {
  staffPageSchema,
  scanLogPageSchema,
  staffScanResultSchema,
  type StaffScanResult,
} from "@/lib/staff-types";
import { eventCatalogue } from "@/data/eventCatalogue";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,39}$/);
const pageInput = z.object({
  page: z.number().int().min(1).max(40000),
  query: z.string().trim().max(80),
});
export const getStaffAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { staffPrivateHeaders } = await import("@/lib/staff-security.server");
  staffPrivateHeaders();
  const { staffIdentity } = await import("@/lib/staff-session.server");
  const { testTeamAllowed } = await import("@/lib/staff-rollout.server");
  const staff = await staffIdentity();
  return {
    staff,
    serverNow: new Date().toISOString(),
    enabled: process.env.STAFF_CHECKIN_ENABLED === "true" && testTeamAllowed(staff?.username),
  };
});
export const loginStaff = createServerFn({ method: "POST" })
  .validator(z.object({ username, password: z.string().min(1).max(200) }).strict())
  .handler(async ({ data }) => {
    const { staffPrivateHeaders, trustedStaffMutation } =
      await import("@/lib/staff-security.server");
    staffPrivateHeaders();
    if (!trustedStaffMutation()) throw new Error("Sign-in request rejected.");
    const { signInStaff } = await import("@/lib/staff-session.server");
    return signInStaff(data.username, data.password);
  });
export const logoutStaff = createServerFn({ method: "POST" }).handler(async () => {
  const { staffPrivateHeaders, trustedStaffMutation } = await import("@/lib/staff-security.server");
  staffPrivateHeaders();
  if (!trustedStaffMutation()) throw new Error("Sign-out request rejected.");
  const { signOutStaff } = await import("@/lib/staff-session.server");
  await signOutStaff();
  return { ok: true };
});
export const scanStaffPass = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        qr: z.string().min(1).max(256),
        eventKey: z.string().min(3).max(160),
        gate: z.string().min(1).max(60),
      })
      .strict(),
  )
  .handler(async ({ data }): Promise<StaffScanResult> => {
    const { staffPrivateHeaders, trustedStaffMutation, staffCookieHash, tokenDigest } =
      await import("@/lib/staff-security.server");
    staffPrivateHeaders();
    if (!trustedStaffMutation()) return { result: "unauthorized" };
    const hash = staffCookieHash();
    if (!hash) return { result: "unauthorized" };
    if (process.env.STAFF_CHECKIN_ENABLED !== "true") return { result: "disabled" };
    try {
      if (process.env.STAFF_CHECKIN_TEST_MODE === "true") {
        const { staffIdentity } = await import("@/lib/staff-session.server");
        const { testTeamAllowed } = await import("@/lib/staff-rollout.server");
        if (!testTeamAllowed((await staffIdentity())?.username)) return { result: "unauthorized" };
      }
      const { staffDb } = await import("@/lib/staff-db.server");
      const { data: result, error } = await staffDb.rpc("redeem_staff_admission", {
        p_session_hash: hash,
        p_event: data.eventKey,
        p_gate: data.gate,
        p_token: parsePassQr(data.qr),
        p_hash: tokenDigest(data.qr),
      });
      if (error) return { result: "server_error" };
      const parsed = z.object({ result: staffScanResultSchema.shape.result }).parse(result);
      return ["accepted", "already_used"].includes(parsed.result)
        ? staffScanResultSchema.parse(result)
        : parsed;
    } catch {
      return { result: "server_error" };
    }
  });

async function adminGuard(mutation = false) {
  const { staffPrivateHeaders, trustedStaffMutation } = await import("@/lib/staff-security.server");
  staffPrivateHeaders();
  if (mutation && !trustedStaffMutation()) throw new Error("Request rejected.");
  const { requireAdminSession } = await import("@/lib/admin-session.server");
  const session = await requireAdminSession();
  if (!session) throw new Error("Admin sign-in is required.");
  return session.data.sessionId!;
}
export const getStaffAdminPage = createServerFn({ method: "GET" })
  .validator(pageInput)
  .handler(async ({ data }) => {
    await adminGuard();
    const { staffDb } = await import("@/lib/staff-db.server");
    const { data: rows, error } = await staffDb.rpc("admin_staff_page", {
      p_page: data.page,
      p_query: data.query,
    });
    if (error)
      throw new Error(
        "Team management is not ready. Apply the reviewed check-in database migration first.",
      );
    return staffPageSchema.parse(rows);
  });
export const getStaffScanLogs = createServerFn({ method: "GET" })
  .validator(z.object({
    page: z.number().int().min(1).max(40000),
    event: z.string().max(160),
    date: z.union([z.literal(""), z.string().date()]).optional(),
    gate: z.string().trim().max(60).optional(),
    staff: z.union([z.literal(""), z.string().uuid()]).optional(),
    query: z.string().trim().max(80).optional(),
  }).strict())
  .handler(async ({ data }) => {
    await adminGuard();
    const { staffDb } = await import("@/lib/staff-db.server");
    const { data: rows, error } = await staffDb.rpc("admin_scan_page_filtered", {
      p_page: data.page,
      p_event: data.event,
      p_date: data.date || null,
      p_gate: data.gate || "",
      p_staff: data.staff || null,
      p_query: data.query || "",
    });
    if (error) throw new Error("Scan history is unavailable. Please retry.");
    return scanLogPageSchema.parse(rows);
  });
const mutationSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      username,
      displayName: z.string().trim().min(2).max(100),
    })
    .strict(),
  z.object({ action: z.literal("reset"), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("state"), id: z.string().uuid(), active: z.boolean() }).strict(),
  z
    .object({
      action: z.literal("assign"),
      id: z.string().uuid(),
      eventKey: z.string().min(3).max(160),
      gate: z.string().trim().min(1).max(60),
    })
    .strict(),
  z
    .object({
      action: z.literal("assign_scope"),
      id: z.string().uuid(),
      scope: z.enum(["all_days", "all_events", "all"]),
      gate: z.string().trim().min(1).max(60),
    })
    .strict(),
  z
    .object({
      action: z.literal("unassign"),
      id: z.string().uuid(),
      eventKey: z.string().min(3).max(160),
      gate: z.string().trim().min(1).max(60),
    })
    .strict(),
]);
export const manageStaff = createServerFn({ method: "POST" })
  .validator(mutationSchema)
  .handler(async ({ data }) => {
    const actor = await adminGuard(true);
    const { staffDb } = await import("@/lib/staff-db.server");
    const { staffFingerprint } = await import("@/lib/staff-security.server");
    const limit = await staffDb.rpc("consume_staff_attempt", {
      p_key: staffFingerprint("manage:" + actor),
      p_max: 30,
      p_seconds: 60,
    });
    if (limit.error || !limit.data) throw new Error("Please pause briefly and retry.");
    let password: string | undefined;
    const values: Record<string, string | boolean | { eventKey: string; eventName: string }[]> = {};
    if (data.action === "create" || data.action === "reset") {
      const { makeStaffPassword, hashStaffPassword } = await import("@/lib/staff-password.server");
      password = makeStaffPassword();
      values.hash = await hashStaffPassword(password);
      if (data.action === "create") {
        values.username = data.username;
        values.displayName = data.displayName;
      }
    } else if (data.action === "state") values.active = data.active;
    else if (data.action === "assign_scope") {
      // Expand on the server: the browser cannot supply wildcard/forged permissions.
      const days = [18, 19, 20].map((day) => ({
        eventKey: `day:2026-12-${day}`,
        eventName: `Festival day / 2026-12-${day}`,
      }));
      const events = eventCatalogue.map((event) => ({
        eventKey: "event:" + event.id,
        eventName: event.name,
      }));
      const entries =
        data.scope === "all_days"
          ? days
          : data.scope === "all_events"
            ? events
            : [...days, ...events];
      values.assignments = [...new Map(entries.map((entry) => [entry.eventKey, entry])).values()];
      if (!values.assignments.length || values.assignments.length > 200)
        throw new Error("This access selection is too large. Assign a smaller scope.");
      values.scope = data.scope;
      values.gate = data.gate;
    } else {
      values.eventKey = data.eventKey;
      values.gate = data.gate;
      if (data.action === "assign") {
        const day = /^day:2026-12-(18|19|20)$/.test(data.eventKey);
        const event = eventCatalogue.find((e) => "event:" + e.id === data.eventKey);
        if (!day && !event) throw new Error("Choose a published event or festival day.");
        values.eventName = day ? "Festival day / " + data.eventKey.slice(4) : event!.name;
      }
    }
    const { data: id, error } = await staffDb.rpc("admin_manage_staff", {
      p_actor: actor,
      p_action: data.action,
      p_id: "id" in data ? data.id : null,
      p_values: values,
    });
    if (error)
      throw new Error(
        error.code === "23505"
          ? "That team username is already taken."
          : error.message?.includes("assignment_limit")
            ? "This account has reached its access limit. Remove unused gate permissions first."
            : data.action === "assign_scope"
              ? "Bulk access could not be saved. The reviewed database update must be installed, and the team login must be active. Refresh before retrying."
              : "Team change could not be confirmed. Refresh before retrying.",
      );
    return { id, password }; // Generated password shown once to the authenticated organiser only.
  });
