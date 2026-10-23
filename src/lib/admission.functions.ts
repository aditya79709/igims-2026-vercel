import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parsePassQr, PASS_ORIGIN } from "@/lib/pass-url";

const assignmentSchema = z.object({
  eventKey: z.string(),
  eventName: z.string(),
  gate: z.string(),
  role: z.string(),
});
export type StaffAssignment = z.infer<typeof assignmentSchema>;
export const scanResultSchema = z.object({
  result: z.enum([
    "accepted",
    "already_used",
    "invalid_qr",
    "expired",
    "revoked",
    "wrong_event",
    "not_valid_today",
    "ticket_not_found",
    "unauthorized",
    "unapproved",
    "identity_required",
    "rate_limited",
    "disabled",
    "server_error",
  ]),
  details: z
    .object({
      fullName: z.string(),
      delegateId: z.string(),
      college: z.string(),
      eventName: z.string(),
      checkedInAt: z.string(),
      checkedInBy: z.string().nullable().optional(),
      gate: z.string(),
      selectedEvents: z
        .array(z.union([z.string(), z.object({ name: z.string() })]))
        .transform((items) => items.map((item) => (typeof item === "string" ? item : item.name))),
      delegatePassIncluded: z.boolean(),
    })
    .optional(),
});
export type AdmissionResult = z.infer<typeof scanResultSchema>;
function protect() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      Vary: "Authorization",
      "X-Robots-Tag": "noindex, nofollow",
    }),
  );
}
const scanInput = z
  .object({
    qr: z.string().min(1).max(256),
    eventKey: z.string().min(3).max(160),
    gate: z.string().min(1).max(60),
  })
  .strict();

export const getScannerAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    protect();
    const current = await context.supabase.auth.getUser();
    if (current.error || current.data.user?.id !== context.userId)
      throw new Error("Sign in again to use the scanner.");
    // The page can ship before the separately reviewed admission migration.
    if (process.env.STAFF_CHECKIN_ENABLED !== "true") return { assignments: [], enabled: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("staff_admission_context", {
      p_staff: context.userId,
    });
    if (error) throw new Error("Staff scanning is not configured yet. Contact the organiser.");
    return {
      assignments: z.array(assignmentSchema).parse(data),
      enabled: process.env.STAFF_CHECKIN_ENABLED === "true",
    };
  });

/** TanStack POST server endpoint, using the existing Google bearer authentication. */
export const checkInAdmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(scanInput)
  .handler(async ({ context, data }): Promise<AdmissionResult> => {
    protect();
    const request = getRequest();
    const origin = request.headers.get("origin");
    const localOrigin = import.meta.env.DEV ? new URL(request.url).origin : null;
    if (!origin || (origin !== PASS_ORIGIN && origin !== localOrigin))
      return { result: "unauthorized" };
    if (process.env.STAFF_CHECKIN_ENABLED !== "true") return { result: "disabled" };
    try {
      // getUser checks the current server-authenticated user, not editable metadata.
      const current = await context.supabase.auth.getUser();
      if (current.error || current.data.user?.id !== context.userId)
        return { result: "unauthorized" };
      const { createHash } = await import("node:crypto");
      const hash = (value: string) => createHash("sha256").update(value).digest("hex");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: result, error } = await supabaseAdmin.rpc("redeem_admission", {
        p_staff: context.userId,
        p_event: data.eventKey,
        p_gate: data.gate,
        p_token: parsePassQr(data.qr),
        p_hash: hash(data.qr),
      });
      if (error) return { result: "server_error" };
      // SQL returns empty details for denials. Never return backend errors or raw QR.
      const object = z
        .object({ result: scanResultSchema.shape.result, details: z.unknown().optional() })
        .parse(result);
      if (object.result !== "accepted" && object.result !== "already_used")
        return { result: object.result };
      return scanResultSchema.parse(object);
    } catch {
      return { result: "server_error" };
    }
  });
