import type { AdminRegistrationRecord } from "@/lib/admin-records";
import type { Tables } from "@/integrations/supabase/types";

export function localOperationsMessages(now: number): Tables<"site_announcements">[] {
  const day = 86_400_000;
  return Array.from({ length: 14 }, (_, index) => ({
    id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    message:
      index === 0
        ? "Registration operations are ready for the next delegate intake."
        : `Synthetic website message ${index + 1}. This is a local layout example, not a published announcement.`,
    tone: "info",
    link_label: null,
    link_url: null,
    starts_at: new Date(now + (index === 1 ? day : -3 * day)).toISOString(),
    ends_at: index === 2 ? new Date(now - day).toISOString() : null,
    is_active: index < 3,
    created_at: new Date(now - index * day).toISOString(),
    updated_at: new Date(now - index * day).toISOString(),
  }));
}

/** Synthetic UI records only; called exclusively by the DEV dashboard loader. */
export function localOperationsRegistrations(now: string): AdminRegistrationRecord[] {
  const base: AdminRegistrationRecord = {
    accommodation_choice: "not_required",
    college: "Example Medical College",
    confirmation_email_last_requested_at: null,
    consent_accepted_at: now,
    coupon_id: null,
    created_at: now,
    delegate_id: "CRB26-UI0001",
    delegate_pass_included: true,
    discount_amount: 0,
    email: "preview-delegate@example.invalid",
    fest_edition: "2026",
    full_name: "Preview delegate",
    group_size: 1,
    id: "40000000-0000-4000-8000-000000000001",
    amount_due: 1199,
    booking_intent_id: null,
    client_fingerprint: null,
    notes: "Synthetic layout example. Not an attendee or an admission pass.",
    payment_method: "razorpay",
    payment_attempt_id: null,
    payment_attempt_started_at: null,
    payment_status: "paid",
    phone: null,
    promo_code: null,
    refund_policy_accepted_at: now,
    pass_token: "LOCAL-UI-PREVIEW-NOT-A-PASS",
    paid_at: now,
    razorpay_order_id: "order_local_ui_preview",
    razorpay_payment_id: "pay_local_ui_preview",
    registration_type: "individual",
    selected_events: [],
    selected_pronites: [],
    terms_accepted_at: now,
    updated_at: now,
    user_id: null,
    profiles: { year_of_study: "Third year", city: "Patna" },
  };
  return [
    base,
    {
      ...base,
      id: "40000000-0000-4000-8000-000000000002",
      delegate_id: "CRB26-UI0002",
      full_name: "Preview participant with a long compound family name",
      college: "Example Institute of Medical Sciences and Multidisciplinary Clinical Research",
      email: "long-preview-participant-address@example.invalid",
      payment_status: "pending",
      paid_at: null,
      razorpay_payment_id: null,
    },
    {
      ...base,
      id: "40000000-0000-4000-8000-000000000003",
      delegate_id: "CRB26-UI0003",
      full_name: "Preview failed payment",
      payment_status: "failed",
      paid_at: null,
      razorpay_payment_id: null,
    },
  ];
}
