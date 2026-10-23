import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { passAdmissionSnapshotSchema } from "@/lib/admission-days";

export const getPassAdmissionDays = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ delegateId: z.string().regex(/^CRB26-[A-Z0-9]{6}$/) }).strict())
  .handler(async ({ data, context }) => {
    const { staffPrivateHeaders } = await import("@/lib/staff-security.server");
    staffPrivateHeaders();
    const current = await context.supabase.auth.getUser();
    if (current.error || current.data.user?.id !== context.userId)
      throw new Error("Please sign in again.");
    const { staffDb } = await import("@/lib/staff-db.server");
    const { data: snapshot, error } = await staffDb.rpc("pass_admission_days", {
      p_owner: context.userId,
      p_delegate: data.delegateId,
    });
    if (error) throw new Error("Entry status could not be confirmed. Please retry.");
    return passAdmissionSnapshotSchema.nullable().parse(snapshot);
  });
