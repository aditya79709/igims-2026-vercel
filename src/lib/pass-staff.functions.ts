import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { scanEventSelections, verifiedPassState } from "@/lib/pass-verification";

export const getStaffDelegatePass = createServerFn({ method: "GET" })
  .validator(z.object({ token: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeaders(
      new Headers({
        "Cache-Control": "private, no-store, max-age=0",
        Pragma: "no-cache",
        Vary: "Cookie",
        "Referrer-Policy": "no-referrer",
      }),
    );
    // An ordinary Google login is NOT organiser authorisation.
    const { requireAdminSession } = await import("@/lib/admin-session.server");
    try {
      if (!(await requireAdminSession())) return { state: "unauthorised" as const };
    } catch {
      return { state: "unavailable" as const };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("registrations")
      .select(
        "delegate_id, full_name, email, phone, college, user_id, registration_type, delegate_pass_included, selected_events, selected_pronites, accommodation_choice, group_size, payment_status, payment_method, amount_due, fest_edition, created_at",
      )
      .eq("pass_token", data.token)
      .maybeSingle();
    if (error)
      throw new Error("The registration could not be checked. Do not admit until verified.");
    if (!row) return { state: "not_found" as const };
    const profile = row.user_id
      ? await supabaseAdmin
          .from("profiles")
          .select("email, year_of_study, city")
          .eq("id", row.user_id)
          .maybeSingle()
      : null;
    if (profile?.error) throw new Error("Participant details could not be checked. Please retry.");
    return {
      state: "checked" as const,
      checkedAt: new Date().toISOString(),
      validity: verifiedPassState(row.payment_status, row.payment_method),
      details: {
        delegateId: row.delegate_id,
        fullName: row.full_name,
        email: profile?.data?.email ?? row.email,
        phone: row.phone,
        college: row.college,
        yearOfStudy: profile?.data?.year_of_study ?? null,
        city: profile?.data?.city ?? null,
        registrationType: row.registration_type,
        delegatePassIncluded: row.delegate_pass_included,
        events: scanEventSelections(row.selected_events),
        pronites: scanEventSelections(row.selected_pronites),
        accommodation: row.accommodation_choice,
        participants: row.group_size,
        status: row.payment_status,
        amount: row.amount_due,
        edition: row.fest_edition,
        registeredAt: row.created_at,
      },
    };
  });
