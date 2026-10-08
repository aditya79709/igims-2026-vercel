import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

const passSchema = z.object({ token: z.string().uuid() });

export const getDelegatePass = createServerFn({ method: "GET" })
  .validator(passSchema)
  .handler(async ({ data }) => {
    setResponseHeaders(
      new Headers({
        "Cache-Control": "private, no-store, max-age=0",
        Pragma: "no-cache",
      }),
    );

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: found, error } = await supabaseAdmin
        .from("registrations")
        .select(
          "delegate_id, registration_type, delegate_pass_included, payment_method, payment_status, fest_edition",
        )
        .eq("pass_token", data.token)
        .maybeSingle();

      if (error) {
        console.error("[Pass] Unable to verify delegate pass", error.code);
        return { state: "error" as const };
      }
      let registration = found;
      if (!registration && process.env.STAFF_GROUP_PASSES_ENABLED === "true") {
        const { staffDb } = await import("./staff-db.server");
        const member = await staffDb.rpc("member_pass_status", { p_token: data.token });
        if (member.error) return { state: "error" as const };
        registration = z
          .object({
            delegate_id: z.string(),
            registration_type: z.string(),
            delegate_pass_included: z.boolean(),
            payment_method: z.string(),
            payment_status: z.string(),
            fest_edition: z.string(),
          })
          .nullable()
          .parse(member.data);
      }
      if (!registration) return { state: "invalid" as const };

      const pass = {
        delegateId: registration.delegate_id,
        registrationType: registration.registration_type,
        delegatePassIncluded: registration.delegate_pass_included,
        festEdition: registration.fest_edition,
      };

      if (
        registration.payment_status === "test_paid" &&
        registration.payment_method === "not_required"
      ) {
        return { state: "demo" as const, pass };
      }
      if (registration.payment_status !== "paid") return { state: "invalid" as const };

      return {
        state: "active" as const,
        pass,
      };
    } catch {
      // Configuration/network failures must never produce a valid pass or crash the scan screen.
      console.error("[Pass] Verification unavailable");
      return { state: "error" as const };
    }
  });
