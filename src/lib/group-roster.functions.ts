import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { groupRosterSchema, rosterPersonSchema } from "./group-roster-types";

const key = z.object({
  delegateId: z
    .string()
    .trim()
    .regex(/^CRB26-[A-Z0-9]{6}$/),
});
async function guard(mutation: boolean, delegateId: string) {
  const { staffPrivateHeaders, trustedStaffMutation } = await import("./staff-security.server");
  staffPrivateHeaders();
  if (mutation && !trustedStaffMutation()) throw new Error("Request rejected.");
  if (process.env.STAFF_GROUP_PASSES_ENABLED !== "true")
    throw new Error("Group member passes are not enabled yet. Contact the organiser.");
  const { testGroupAllowed } = await import("./staff-rollout.server");
  if (!testGroupAllowed(delegateId))
    throw new Error("This preview is limited to the designated test booking.");
}
async function read(delegateId: string, owner: string | null) {
  const { staffDb } = await import("./staff-db.server");
  const { data, error } = await staffDb.rpc("group_roster_view", {
    p_delegate: delegateId,
    p_owner: owner,
  });
  if (error) throw new Error("Group passes are not available yet. Contact the organiser.");
  return groupRosterSchema.nullable().parse(data);
}
async function admin() {
  const { requireAdminSession } = await import("./admin-session.server");
  const session = await requireAdminSession();
  if (!session) throw new Error("Admin sign-in is required.");
  return session.data.sessionId!;
}
async function throttle(actor: string) {
  const { staffDb } = await import("./staff-db.server");
  const { staffFingerprint } = await import("./staff-security.server");
  const result = await staffDb.rpc("consume_staff_attempt", {
    p_key: staffFingerprint("roster:" + actor),
    p_max: 10,
    p_seconds: 60,
  });
  if (result.error || !result.data) throw new Error("Please pause briefly and retry.");
}
export const getMyGroupRoster = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(key.strict())
  .handler(async ({ data, context }) => {
    await guard(false, data.delegateId);
    const user = await context.supabase.auth.getUser();
    if (user.error || user.data.user?.id !== context.userId)
      throw new Error("Please sign in again.");
    return read(data.delegateId, context.userId);
  });
export const saveMyGroupRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    key
      .extend({
        version: z.number().int().min(0),
        members: z.array(rosterPersonSchema).min(2).max(100),
      })
      .strict(),
  )
  .handler(async ({ data, context }) => {
    await guard(true, data.delegateId);
    // A fresh auth lookup also rejects deleted/disabled customer accounts on this sensitive write.
    const user = await context.supabase.auth.getUser();
    if (user.error || user.data.user?.id !== context.userId)
      throw new Error("Please sign in again.");
    await throttle(context.userId);
    const { staffDb } = await import("./staff-db.server");
    const result = await staffDb.rpc("save_group_roster", {
      p_delegate: data.delegateId,
      p_owner: context.userId,
      p_version: data.version,
      p_members: data.members,
    });
    if (result.error)
      throw new Error(
        "Roster could not be saved. Refresh: the booking must be paid, complete and not already approved.",
      );
    return read(data.delegateId, context.userId);
  });
export const getAdminGroupRoster = createServerFn({ method: "GET" })
  .validator(key.strict())
  .handler(async ({ data }) => {
    await guard(false, data.delegateId);
    await admin();
    return read(data.delegateId, null);
  });
export const approveGroupRoster = createServerFn({ method: "POST" })
  .validator(key.extend({ version: z.number().int().min(0) }).strict())
  .handler(async ({ data }) => {
    await guard(true, data.delegateId);
    const actor = await admin();
    await throttle(actor);
    const { staffDb } = await import("./staff-db.server");
    const result = await staffDb.rpc("approve_group_roster", {
      p_actor: actor,
      p_delegate: data.delegateId,
      p_version: data.version,
    });
    if (result.error)
      throw new Error(
        "Approval could not be confirmed. Refresh and review the complete paid roster before retrying.",
      );
    return read(data.delegateId, null);
  });
