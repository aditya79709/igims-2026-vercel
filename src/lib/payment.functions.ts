import { createHmac, randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP, setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import {
  CEREBREXIA_FEST_EDITION,
  DELEGATE_REGISTRATION_FEE_INR,
  registrationTypeForSelection,
  type RegistrationProductType,
} from "@/config/delegate-registration";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { isValidParticipantPhone, normalizeParticipantPhone } from "@/lib/participant-phone";
import { publicTurnstileSiteKey, verifyRegistrationTurnstile } from "@/lib/turnstile.server";
import {
  eventSnapshotsForIds,
  parseRegistrationEventSnapshots,
  registrationSubtotal,
  type RegistrationEventSnapshot,
} from "@/lib/registration-event-snapshots";

const MAX_SELECTED_EVENTS = 65;
const REGISTRATION_COLUMNS =
  "id, delegate_id, user_id, booking_intent_id, fest_edition, full_name, email, phone, college, registration_type, delegate_pass_included, amount_due, discount_amount, promo_code, coupon_id, selected_events, payment_method, payment_status, razorpay_order_id, razorpay_payment_id, payment_attempt_id, payment_attempt_started_at, paid_at, pass_token, updated_at" as const;

const couponCodeSchema = z.string().trim().max(64, "Coupon code is too long.");

const registrationSchema = z.object({
  bookingIntentId: z.string().uuid("Start a fresh secure registration and try again."),
  phone: z
    .string()
    .trim()
    .min(10, "Enter the participant mobile number.")
    .max(24, "Mobile number is too long.")
    .refine(isValidParticipantPhone, "Enter a valid participant mobile number."),
  selectedEventIds: z
    .array(z.string().trim().min(1).max(120))
    .max(MAX_SELECTED_EVENTS, `Choose no more than ${MAX_SELECTED_EVENTS} events.`)
    .superRefine((eventIds, context) => {
      if (new Set(eventIds).size !== eventIds.length) {
        context.addIssue({
          code: "custom",
          message: "Each event can be selected only once.",
        });
      }
    }),
  delegatePassIncluded: z.boolean(),
  couponCode: couponCodeSchema.optional(),
  acceptedTerms: z.literal(true),
  acceptedRefund: z.literal(true),
  acceptedConsent: z.literal(true),
  turnstileToken: z.string().trim().min(1).max(2048),
});

const couponValidationSchema = z.object({
  couponCode: couponCodeSchema,
  selectedEventIds: registrationSchema.shape.selectedEventIds,
  delegatePassIncluded: registrationSchema.shape.delegatePassIncluded,
});

const verificationSchema = z.object({
  orderId: z.string().regex(/^order_[A-Za-z0-9]+$/),
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  college: string;
  year_of_study: string;
  city: string;
};

type RegistrationRow = {
  id: string;
  delegate_id: string;
  user_id: string | null;
  booking_intent_id: string | null;
  fest_edition: string;
  full_name: string;
  email: string;
  phone: string | null;
  college: string;
  registration_type: string;
  delegate_pass_included: boolean;
  amount_due: number;
  discount_amount: number;
  promo_code: string | null;
  coupon_id: string | null;
  selected_events: Json;
  payment_method: string;
  payment_status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_attempt_id: string | null;
  payment_attempt_started_at: string | null;
  paid_at: string | null;
  pass_token: string;
  updated_at: string;
};

type RegistrationSelection = {
  phone: string;
  delegatePassIncluded: boolean;
  registrationType: RegistrationProductType;
  selectedEvents: RegistrationEventSnapshot[];
  subtotal: number;
};

function protectPrivateResponse() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Authorization, Cookie",
    }),
  );
}

function requestFingerprint(ip: string, userId: string) {
  const secret =
    process.env.REGISTRATION_RATE_LIMIT_SECRET ?? process.env.ADMIN_SESSION_SECRET ?? "";
  if (secret.length < 32) {
    throw new Error("Registration rate limiting is not configured yet. Please try again later.");
  }
  const userAgent = getRequestHeader("user-agent") ?? "unknown";
  return createHmac("sha256", secret).update(`${userId}|${ip}|${userAgent}`).digest("hex");
}

function demoCouponFingerprints(ip: string, userId: string) {
  const secret =
    process.env.REGISTRATION_RATE_LIMIT_SECRET ?? process.env.ADMIN_SESSION_SECRET ?? "";
  if (secret.length < 32) {
    throw new Error("Registration rate limiting is not configured yet. Please try again later.");
  }

  const fingerprints = [
    createHmac("sha256", secret).update(`demo-coupon|account|${userId}`).digest("hex"),
  ];
  if (ip !== "unknown") {
    fingerprints.push(
      createHmac("sha256", secret).update(`demo-coupon|network|${ip}`).digest("hex"),
    );
  }
  return fingerprints;
}

function profileIsComplete(profile: ProfileRow | null): profile is ProfileRow {
  return Boolean(
    profile?.id &&
    profile.email?.trim() &&
    profile.full_name?.trim() &&
    profile.college?.trim() &&
    profile.year_of_study?.trim() &&
    profile.city?.trim(),
  );
}

function configuredDelegateFee() {
  if (DELEGATE_REGISTRATION_FEE_INR === null) {
    throw new Error("Delegate fee will be announced. Registration payment is not open yet.");
  }
  if (!Number.isSafeInteger(DELEGATE_REGISTRATION_FEE_INR) || DELEGATE_REGISTRATION_FEE_INR <= 0) {
    throw new Error("The Delegate Registration fee is not configured correctly.");
  }
  return DELEGATE_REGISTRATION_FEE_INR;
}

function resolveRegistrationPricing(delegatePassIncluded: boolean, selectedEventIds: string[]) {
  const selectedEvents = eventSnapshotsForIds(selectedEventIds);
  if (selectedEvents.length !== selectedEventIds.length) {
    throw new Error("One or more selected events are not available in the CEREBREXIA catalogue.");
  }
  if (!delegatePassIncluded && selectedEvents.length === 0) {
    throw new Error("Choose the Three-Day Delegate Pass, at least one event, or both.");
  }
  const delegateFee = delegatePassIncluded ? configuredDelegateFee() : 0;
  const subtotal = selectedEvents.reduce((total, event) => total + event.fee, delegateFee);
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0) {
    throw new Error("The registration total could not be calculated safely.");
  }
  return {
    delegatePassIncluded,
    registrationType: registrationTypeForSelection(delegatePassIncluded, selectedEvents.length),
    selectedEvents,
    subtotal,
  };
}

function resolveRegistrationSelection(
  phone: string,
  delegatePassIncluded: boolean,
  selectedEventIds: string[],
): RegistrationSelection {
  return {
    phone: normalizeParticipantPhone(phone),
    ...resolveRegistrationPricing(delegatePassIncluded, selectedEventIds),
  };
}

function registrationProductChanged(stored: RegistrationRow, selection: RegistrationSelection) {
  return (
    stored.delegate_pass_included !== selection.delegatePassIncluded ||
    stored.registration_type !== selection.registrationType ||
    selectedEventsChanged(stored.selected_events, selection.selectedEvents)
  );
}

function selectedEventsChanged(storedValue: Json, selectedEvents: RegistrationEventSnapshot[]) {
  const stored = parseRegistrationEventSnapshots(storedValue);
  if (stored.length !== selectedEvents.length) return true;
  const storedById = new Map(stored.map((event) => [event.id, event]));
  return selectedEvents.some((selected) => {
    const event = storedById.get(selected.id);
    return (
      !event ||
      event.name !== selected.name ||
      event.category !== selected.category ||
      event.fee !== selected.fee
    );
  });
}

function selectedEventsJson(selectedEvents: RegistrationEventSnapshot[]) {
  return selectedEvents as unknown as Json;
}

function isDemoRegistration(row: RegistrationRow) {
  return row.payment_status === "test_paid" && row.payment_method === "not_required";
}

async function loadCompletedProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  googleEmail: string,
) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, college, year_of_study, city")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    console.error("[Registration] Unable to load the authenticated profile", error);
    throw new Error("Your CEREBREXIA profile could not be verified.");
  }
  const profile = data as ProfileRow | null;
  if (!profileIsComplete(profile)) {
    throw new Error("Complete your CEREBREXIA profile before registering.");
  }
  if (profile.email.trim().toLowerCase() !== googleEmail) {
    throw new Error(
      "Your verified Google email changed. Reopen Profile to synchronize it before registering.",
    );
  }
  return profile;
}

function publicRegistration(row: RegistrationRow) {
  const demo = isDemoRegistration(row);
  const passReady = row.payment_status === "paid" || demo;
  return {
    delegateId: passReady ? row.delegate_id : null,
    bookingIntentId: row.booking_intent_id,
    festEdition: row.fest_edition,
    registrationType: row.registration_type,
    delegatePassIncluded: row.delegate_pass_included,
    amountDue: row.amount_due,
    subtotal: registrationSubtotal(row.amount_due, row.discount_amount),
    discountAmount: row.discount_amount,
    selectedEvents: parseRegistrationEventSnapshots(row.selected_events),
    demo,
    paymentStatus: row.payment_status,
    passToken: passReady ? row.pass_token : null,
  };
}

async function loadRegistrationByIntent(userId: string, bookingIntentId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("registrations")
    .select(REGISTRATION_COLUMNS)
    .eq("user_id", userId)
    .eq("fest_edition", CEREBREXIA_FEST_EDITION)
    .eq("booking_intent_id", bookingIntentId)
    .maybeSingle();
  if (error) {
    console.error("[Registration] Unable to load the account registration", error);
    throw new Error("Your Delegate Registration could not be loaded.");
  }
  return data as RegistrationRow | null;
}

async function loadRegistrationById(registrationId: string, userId?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin
    .from("registrations")
    .select(REGISTRATION_COLUMNS)
    .eq("id", registrationId);
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query.maybeSingle();
  if (error) {
    console.error("[Registration] Unable to load the requested registration", error);
    throw new Error("Your Delegate Registration could not be loaded.");
  }
  return data as RegistrationRow | null;
}

async function loadRegistrationByOrder(userId: string, orderId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("registrations")
    .select(REGISTRATION_COLUMNS)
    .eq("user_id", userId)
    .eq("razorpay_order_id", orderId)
    .maybeSingle();
  if (error) {
    console.error("[Registration] Unable to load the linked payment order", error);
    throw new Error("The payment order could not be verified for this account.");
  }
  return data as RegistrationRow | null;
}

async function loadLatestRegistration(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("registrations")
    .select(REGISTRATION_COLUMNS)
    .eq("user_id", userId)
    .eq("fest_edition", CEREBREXIA_FEST_EDITION)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[Registration] Unable to load the latest account registration", error);
    throw new Error("Your Delegate Registration could not be loaded.");
  }
  return data as RegistrationRow | null;
}

function paymentUnavailable() {
  return {
    configured: false as const,
    fee: DELEGATE_REGISTRATION_FEE_INR,
  };
}

function checkoutFor(row: RegistrationRow, keyId: string, testMode: boolean) {
  const orderId = row.razorpay_order_id;
  if (!orderId?.startsWith("order_")) return paymentUnavailable();
  return {
    configured: true as const,
    keyId,
    orderId,
    amount: row.amount_due * 100,
    currency: "INR" as const,
    testMode,
    fee: row.amount_due,
  };
}

async function liveCheckoutCanReplaceTestPayment() {
  const { razorpayConfiguration } = await import("@/lib/razorpay.server");
  const configuration = razorpayConfiguration();
  return (
    configuration.checkoutConfigured &&
    !configuration.testMode &&
    configuration.keyId.startsWith("rzp_live_")
  );
}

async function findOrCreateRegistration(
  profile: ProfileRow,
  fingerprint: string,
  selection: RegistrationSelection,
  bookingIntentId: string,
  preserveManagedCoupon = false,
) {
  const existing = await loadRegistrationByIntent(profile.id, bookingIntentId);
  if (existing) {
    if (
      existing.payment_status === "paid" ||
      existing.payment_status === "refunded" ||
      isDemoRegistration(existing)
    ) {
      return existing;
    }

    const replacingTestPayment =
      existing.payment_status === "test_paid" && (await liveCheckoutCanReplaceTestPayment());
    if (existing.payment_status === "test_paid" && !replacingTestPayment) return existing;

    const productSelectionChanged = registrationProductChanged(existing, selection);
    if (existing.razorpay_order_id && productSelectionChanged) {
      throw new Error(
        "Your payment price is already locked. Complete that payment or contact the organising team.",
      );
    }
    const pricingChanged =
      replacingTestPayment ||
      productSelectionChanged ||
      (!preserveManagedCoupon &&
        (existing.amount_due !== selection.subtotal ||
          existing.discount_amount !== 0 ||
          existing.promo_code !== null ||
          existing.coupon_id !== null ||
          existing.payment_method !== "razorpay"));
    const now = new Date().toISOString();
    const updateValues = {
      full_name: profile.full_name.trim(),
      email: profile.email.trim().toLowerCase(),
      phone: selection.phone,
      college: profile.college.trim(),
      registration_type: selection.registrationType,
      delegate_pass_included: selection.delegatePassIncluded,
      group_size: 1,
      promo_code: preserveManagedCoupon ? existing.promo_code : null,
      coupon_id: preserveManagedCoupon ? existing.coupon_id : null,
      discount_amount: preserveManagedCoupon ? existing.discount_amount : 0,
      amount_due: preserveManagedCoupon ? existing.amount_due : selection.subtotal,
      selected_events: selectedEventsJson(selection.selectedEvents),
      client_fingerprint: fingerprint,
      payment_method: "razorpay",
      payment_status: "pending",
      razorpay_order_id: pricingChanged ? null : existing.razorpay_order_id,
      razorpay_payment_id: pricingChanged ? null : existing.razorpay_payment_id,
      payment_attempt_id: pricingChanged ? null : existing.payment_attempt_id,
      payment_attempt_started_at: pricingChanged ? null : existing.payment_attempt_started_at,
      paid_at: pricingChanged ? null : existing.paid_at,
      terms_accepted_at: now,
      refund_policy_accepted_at: now,
      consent_accepted_at: now,
    };
    const allowedStatuses = replacingTestPayment
      ? ["pending", "failed", "test_paid"]
      : ["pending", "failed"];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("registrations")
      .update(updateValues)
      .eq("id", existing.id)
      .eq("updated_at", existing.updated_at)
      .in("payment_status", allowedStatuses)
      .select(REGISTRATION_COLUMNS)
      .maybeSingle();
    if (error) {
      console.error("[Registration] Unable to update the registration builder selection", error);
      throw new Error("Your Delegate Registration choices could not be saved.");
    }
    if (updated) return updated as RegistrationRow;

    const latest = await loadRegistrationById(existing.id, profile.id);
    if (
      latest &&
      (latest.payment_status === "paid" ||
        latest.payment_status === "refunded" ||
        latest.payment_status === "test_paid")
    ) {
      return latest;
    }
    if (latest) {
      throw new Error(
        "Your registration choices changed during payment preparation. Review them and try again.",
      );
    }
    throw new Error("Your Delegate Registration could not be loaded.");
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from("registrations")
    .insert({
      user_id: profile.id,
      booking_intent_id: bookingIntentId,
      fest_edition: CEREBREXIA_FEST_EDITION,
      full_name: profile.full_name.trim(),
      email: profile.email.trim().toLowerCase(),
      phone: selection.phone,
      college: profile.college.trim(),
      registration_type: selection.registrationType,
      delegate_pass_included: selection.delegatePassIncluded,
      group_size: 1,
      promo_code: null,
      coupon_id: null,
      discount_amount: 0,
      notes: null,
      amount_due: selection.subtotal,
      selected_events: selectedEventsJson(selection.selectedEvents),
      selected_pronites: [],
      accommodation_choice: "self_arranged",
      client_fingerprint: fingerprint,
      payment_method: "razorpay",
      payment_status: "pending",
      paid_at: null,
      terms_accepted_at: now,
      refund_policy_accepted_at: now,
      consent_accepted_at: now,
    })
    .select(REGISTRATION_COLUMNS)
    .single();

  if (!error && data) return data as RegistrationRow;
  if (error?.code === "23505") {
    const concurrent = await loadRegistrationByIntent(profile.id, bookingIntentId);
    if (concurrent) return concurrent;
  }
  console.error("[Registration] Supabase rejected Delegate Registration", error);
  throw new Error("The Delegate Registration could not be saved.");
}

const DEMO_COUPON_ERROR =
  "The coupon could not be applied. Check the code or continue without a coupon.";
const DEMO_PROMO_MARKER = "ORGANISER_DEMO";

type CouponResolution =
  | { kind: "demo"; discountAmount: number; amountDue: 0; displayName: string }
  | {
      kind: "managed";
      discountAmount: number;
      amountDue: number;
      displayName: string;
      couponId: string;
    };

async function consumeDemoCouponAttempt(fingerprint: string, success: boolean) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("consume_demo_coupon_attempt", {
    p_fingerprint: fingerprint,
    p_success: success,
    p_window_seconds: 15 * 60,
    p_max_attempts: 5,
  });
  if (error) {
    console.error("[Registration] Demo coupon rate limit could not be checked", error.code);
    throw new Error(DEMO_COUPON_ERROR);
  }
  return data === true;
}

async function consumeDemoCouponAttempts(fingerprints: string[], success: boolean) {
  const decisions = await Promise.all(
    fingerprints.map((fingerprint) => consumeDemoCouponAttempt(fingerprint, success)),
  );
  return success && decisions.every(Boolean);
}

async function resolveCouponForPreview(options: {
  code: string;
  googleEmail: string;
  userId: string;
  ip: string;
  subtotal: number;
}): Promise<CouponResolution> {
  const fingerprints = demoCouponFingerprints(options.ip, options.userId);
  const { evaluateDemoCoupon } = await import("@/lib/demo-registration.server");
  const demoCoupon = evaluateDemoCoupon(options.code, options.googleEmail);

  // A configured demo-code match never falls through to the managed coupon
  // catalogue, even when the current Google account is not allowlisted.
  if (demoCoupon.promoCode) {
    const accepted = await consumeDemoCouponAttempts(fingerprints, demoCoupon.eligible);
    if (!demoCoupon.eligible || !accepted) throw new Error(DEMO_COUPON_ERROR);
    return {
      kind: "demo",
      discountAmount: options.subtotal,
      amountDue: 0,
      displayName: "Organiser demo",
    };
  }

  try {
    const { previewManagedCoupon } = await import("@/lib/coupons.server");
    const quote = await previewManagedCoupon({
      code: options.code,
      userId: options.userId,
      subtotal: options.subtotal,
    });
    const accepted = await consumeDemoCouponAttempts(fingerprints, true);
    if (!accepted) throw new Error(DEMO_COUPON_ERROR);
    return {
      kind: "managed",
      discountAmount: quote.discountAmount,
      amountDue: quote.amountDue,
      displayName: quote.displayName,
      couponId: quote.couponId,
    };
  } catch {
    await consumeDemoCouponAttempts(fingerprints, false).catch(() => false);
    throw new Error(DEMO_COUPON_ERROR);
  }
}

async function activateDemoRegistration(
  profile: ProfileRow,
  fingerprint: string,
  selection: RegistrationSelection,
  bookingIntentId: string,
  existing: RegistrationRow | null,
) {
  if (existing?.payment_status === "paid" || existing?.payment_status === "refunded") {
    throw new Error("A paid or refunded registration cannot be replaced by a demo pass.");
  }
  if (existing && isDemoRegistration(existing)) return existing;

  const now = new Date().toISOString();
  const demoValues = {
    user_id: profile.id,
    booking_intent_id: bookingIntentId,
    fest_edition: CEREBREXIA_FEST_EDITION,
    full_name: profile.full_name.trim(),
    email: profile.email.trim().toLowerCase(),
    phone: selection.phone,
    college: profile.college.trim(),
    registration_type: selection.registrationType,
    delegate_pass_included: selection.delegatePassIncluded,
    group_size: 1,
    // Never retain the temporary coupon secret after its server-side check.
    promo_code: DEMO_PROMO_MARKER,
    coupon_id: null,
    discount_amount: selection.subtotal,
    amount_due: 0,
    selected_events: selectedEventsJson(selection.selectedEvents),
    selected_pronites: [] as Json,
    accommodation_choice: "self_arranged",
    client_fingerprint: fingerprint,
    payment_method: "not_required",
    payment_status: "test_paid",
    razorpay_order_id: null,
    razorpay_payment_id: null,
    payment_attempt_id: null,
    payment_attempt_started_at: null,
    paid_at: now,
    terms_accepted_at: now,
    refund_policy_accepted_at: now,
    consent_accepted_at: now,
  };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  if (existing) {
    const { data, error } = await supabaseAdmin
      .from("registrations")
      .update(demoValues)
      .eq("id", existing.id)
      .in("payment_status", ["pending", "failed", "test_paid"])
      .select(REGISTRATION_COLUMNS)
      .maybeSingle();
    if (error) {
      console.error("[Registration] Unable to activate the demo registration", error);
      throw new Error("The demo registration could not be activated.");
    }
    if (data) return data as RegistrationRow;

    const latest = await loadRegistrationById(existing.id, profile.id);
    if (latest && isDemoRegistration(latest)) return latest;
    if (latest?.payment_status === "paid" || latest?.payment_status === "refunded") {
      throw new Error("A paid or refunded registration cannot be replaced by a demo pass.");
    }
    throw new Error("The demo registration could not be activated.");
  }

  const { data, error } = await supabaseAdmin
    .from("registrations")
    .insert({ ...demoValues, notes: null })
    .select(REGISTRATION_COLUMNS)
    .single();
  if (!error && data) return data as RegistrationRow;

  if (error?.code === "23505") {
    const concurrent = await loadRegistrationByIntent(profile.id, bookingIntentId);
    if (concurrent && isDemoRegistration(concurrent)) return concurrent;
    if (concurrent) {
      return activateDemoRegistration(profile, fingerprint, selection, bookingIntentId, concurrent);
    }
  }
  console.error("[Registration] Supabase rejected the demo registration", error);
  throw new Error("The demo registration could not be activated.");
}

async function dispatchRegistrationNotificationsSafely(registrationId: string) {
  try {
    const { dispatchRegistrationNotifications } =
      await import("@/lib/registration-notifications.server");
    await dispatchRegistrationNotifications({ registrationId });
  } catch (error) {
    // The database outbox remains authoritative; delivery failures must never
    // undo an otherwise valid organiser demo registration.
    console.error("[Registration] Confirmed; notification delivery is pending", error);
  }
}

async function ensureRazorpayOrder(row: RegistrationRow) {
  const { createRazorpayOrder, razorpayConfiguration } = await import("@/lib/razorpay.server");
  const configuration = razorpayConfiguration();
  if (!configuration.checkoutConfigured) {
    throw new Error("Online payment is not configured yet. Please try again later.");
  }
  if (row.razorpay_order_id?.startsWith("order_")) {
    return checkoutFor(row, configuration.keyId, configuration.testMode);
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const attemptId = randomUUID();
  const attemptStartedAt = new Date().toISOString();
  let { data: claimed, error: claimError } = await supabaseAdmin
    .from("registrations")
    .update({ payment_attempt_id: attemptId, payment_attempt_started_at: attemptStartedAt })
    .eq("id", row.id)
    .eq("updated_at", row.updated_at)
    .eq("amount_due", row.amount_due)
    .in("payment_status", ["pending", "failed"])
    .is("razorpay_order_id", null)
    .is("payment_attempt_id", null)
    .select("id")
    .maybeSingle();
  if (claimError) throw new Error("Payment preparation could not be started.");

  if (!claimed) {
    const latest = await loadRegistrationById(row.id, row.user_id!);
    if (latest?.razorpay_order_id?.startsWith("order_")) {
      return checkoutFor(latest, configuration.keyId, configuration.testMode);
    }
    const staleBefore = Date.now() - 2 * 60 * 1000;
    const existingStartedAt = latest?.payment_attempt_started_at
      ? new Date(latest.payment_attempt_started_at).getTime()
      : Date.now();
    if (
      latest?.payment_attempt_id &&
      Number.isFinite(existingStartedAt) &&
      existingStartedAt < staleBefore
    ) {
      const staleAttemptId = latest.payment_attempt_id;
      const reclaimed = await supabaseAdmin
        .from("registrations")
        .update({ payment_attempt_id: attemptId, payment_attempt_started_at: attemptStartedAt })
        .eq("id", row.id)
        .eq("updated_at", latest.updated_at)
        .eq("amount_due", row.amount_due)
        .in("payment_status", ["pending", "failed"])
        .is("razorpay_order_id", null)
        .eq("payment_attempt_id", staleAttemptId)
        .select("id")
        .maybeSingle();
      claimed = reclaimed.data;
      claimError = reclaimed.error;
      if (claimError) throw new Error("Payment preparation could not be resumed.");
    }
    if (!claimed) {
      return { configured: false as const, fee: row.amount_due, processing: true as const };
    }
  }

  // Keep the short-lived claim after an ambiguous provider/network failure.
  // A retry may safely reclaim it after the two-minute lease expires.
  const order = await createRazorpayOrder(row.amount_due, row.delegate_id);
  const { data: linked, error } = await supabaseAdmin
    .from("registrations")
    .update({
      razorpay_order_id: order.id,
      payment_attempt_id: null,
      payment_attempt_started_at: null,
    })
    .eq("id", row.id)
    .eq("payment_attempt_id", attemptId)
    .select(REGISTRATION_COLUMNS)
    .maybeSingle();
  if (error || !linked) {
    console.error("[Registration] Unable to link the Razorpay order", error);
    throw new Error("The payment order could not be linked to this registration.");
  }
  return checkoutFor(linked as RegistrationRow, configuration.keyId, configuration.testMode);
}

export const getMyDelegateRegistration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    protectPrivateResponse();
    const row = await loadLatestRegistration(context.userId);
    const { razorpayConfiguration } = await import("@/lib/razorpay.server");
    const configuration = razorpayConfiguration();
    return {
      fee: DELEGATE_REGISTRATION_FEE_INR,
      registration: row ? publicRegistration(row) : null,
      paymentAvailable: configuration.checkoutConfigured,
      testMode: configuration.testMode,
      turnstileSiteKey: publicTurnstileSiteKey(),
    };
  });

/** Read-only provisional quote. Final submit independently revalidates and reserves. */
export const validateRegistrationCoupon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(couponValidationSchema)
  .handler(async ({ data, context }) => {
    protectPrivateResponse();
    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    const pricing = resolveRegistrationPricing(data.delegatePassIncluded, data.selectedEventIds);
    const coupon = await resolveCouponForPreview({
      code: data.couponCode,
      googleEmail: context.googleEmail,
      userId: context.userId,
      ip,
      subtotal: pricing.subtotal,
    });
    return {
      valid: true as const,
      kind: coupon.kind,
      displayName: coupon.displayName,
      registrationType: pricing.registrationType,
      delegatePassIncluded: pricing.delegatePassIncluded,
      selectedEvents: pricing.selectedEvents,
      subtotal: pricing.subtotal,
      discountAmount: coupon.discountAmount,
      amountDue: coupon.amountDue,
    };
  });

export const submitRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(registrationSchema)
  .handler(async ({ data, context }) => {
    protectPrivateResponse();

    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    await verifyRegistrationTurnstile(data.turnstileToken, ip);
    const fingerprint = requestFingerprint(ip, context.userId);
    const profile = await loadCompletedProfile(
      context.supabase,
      context.userId,
      context.googleEmail,
    );
    const selection = resolveRegistrationSelection(
      data.phone,
      data.delegatePassIncluded,
      data.selectedEventIds,
    );

    const existing = await loadRegistrationByIntent(context.userId, data.bookingIntentId);
    if (existing?.payment_status === "paid" || (existing && isDemoRegistration(existing))) {
      return {
        registration: publicRegistration(existing),
        payment: paymentUnavailable(),
        alreadyRegistered: true,
      };
    }
    if (existing?.payment_status === "refunded") {
      throw new Error(
        "This edition's Delegate Registration was refunded. Contact the organising team.",
      );
    }

    const suppliedCoupon = data.couponCode?.trim() ?? "";
    const resolvedCoupon = suppliedCoupon
      ? await resolveCouponForPreview({
          code: suppliedCoupon,
          googleEmail: context.googleEmail,
          userId: context.userId,
          ip,
          subtotal: selection.subtotal,
        })
      : null;
    if (resolvedCoupon?.kind === "demo") {
      const demoRegistration = await activateDemoRegistration(
        profile,
        fingerprint,
        selection,
        data.bookingIntentId,
        existing,
      );
      await dispatchRegistrationNotificationsSafely(demoRegistration.id);
      return {
        registration: publicRegistration(demoRegistration),
        payment: paymentUnavailable(),
        alreadyRegistered: Boolean(existing),
      };
    }

    if (!existing) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: registrationAllowed, error } = await supabaseAdmin.rpc(
        "consume_registration_submit_attempt",
        {
          p_fingerprint: fingerprint,
          p_window_seconds: 10 * 60,
          p_max_attempts: 3,
        },
      );
      if (error) throw new Error("The registration service is temporarily unavailable.");
      if (registrationAllowed !== true) {
        throw new Error("Too many registration attempts. Please wait ten minutes and try again.");
      }
    }

    if (!resolvedCoupon && existing?.coupon_id) {
      const { clearManagedCoupon } = await import("@/lib/coupons.server");
      await clearManagedCoupon({
        userId: context.userId,
        registrationId: existing.id,
        subtotal: selection.subtotal,
      });
    }

    let row = await findOrCreateRegistration(
      profile,
      fingerprint,
      selection,
      data.bookingIntentId,
      resolvedCoupon?.kind === "managed",
    );
    if (row.payment_status === "paid" || row.payment_status === "test_paid") {
      return {
        registration: publicRegistration(row),
        payment: paymentUnavailable(),
        alreadyRegistered: true,
      };
    }
    if (row.payment_status === "refunded") {
      throw new Error(
        "This edition's Delegate Registration was refunded. Contact the organising team.",
      );
    }

    if (resolvedCoupon?.kind === "managed") {
      const { clearManagedCoupon, confirmManagedComplimentaryCoupon, reserveManagedCoupon } =
        await import("@/lib/coupons.server");
      let reservedQuote: Awaited<ReturnType<typeof reserveManagedCoupon>>;
      try {
        reservedQuote = await reserveManagedCoupon({
          code: suppliedCoupon,
          userId: context.userId,
          registrationId: row.id,
          subtotal: selection.subtotal,
        });
      } catch (error) {
        await clearManagedCoupon({
          userId: context.userId,
          registrationId: row.id,
          subtotal: selection.subtotal,
        }).catch(() => undefined);
        throw error;
      }
      const reserved = await loadRegistrationById(row.id, context.userId);
      if (!reserved || reserved.coupon_id !== resolvedCoupon.couponId) {
        throw new Error(DEMO_COUPON_ERROR);
      }
      row = reserved;

      if (reservedQuote.amountDue === 0) {
        await confirmManagedComplimentaryCoupon({
          userId: context.userId,
          registrationId: row.id,
        });
        const confirmed = await loadRegistrationById(row.id, context.userId);
        if (
          !confirmed ||
          confirmed.payment_status !== "paid" ||
          confirmed.payment_method !== "not_required" ||
          confirmed.amount_due !== 0 ||
          confirmed.coupon_id !== resolvedCoupon.couponId
        ) {
          throw new Error("The complimentary registration could not be confirmed safely.");
        }
        await dispatchRegistrationNotificationsSafely(confirmed.id);
        return {
          registration: publicRegistration(confirmed),
          payment: paymentUnavailable(),
          alreadyRegistered: Boolean(existing),
        };
      }
    }

    return {
      registration: publicRegistration(row),
      payment: await ensureRazorpayOrder(row),
      alreadyRegistered: Boolean(existing),
    };
  });

export const verifyRazorpayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(verificationSchema)
  .handler(async ({ data, context }) => {
    protectPrivateResponse();
    const {
      fetchRazorpayOrder,
      fetchRazorpayPayment,
      markRegistrationPaymentPaid,
      verifyCheckoutSignature,
      verifyOrderAgainstRegistration,
      verifyPaymentAgainstOrder,
    } = await import("@/lib/razorpay.server");

    // Razorpay explicitly recommends using the order ID retained on the server
    // for signature verification. Never trust the callback's order ID alone.
    const linkedRegistration = await loadRegistrationByOrder(context.userId, data.orderId);
    const serverOrderId = linkedRegistration?.razorpay_order_id;
    if (!serverOrderId || !verifyCheckoutSignature(serverOrderId, data.paymentId, data.signature)) {
      return { ok: false as const, message: "The payment signature is invalid." };
    }

    const [order, payment] = await Promise.all([
      fetchRazorpayOrder(serverOrderId),
      fetchRazorpayPayment(data.paymentId),
    ]);
    const registrationMatch = await verifyOrderAgainstRegistration(
      order,
      linkedRegistration.delegate_id,
      context.userId,
    );
    if (!registrationMatch.ok || !verifyPaymentAgainstOrder(payment, order)) {
      return {
        ok: false as const,
        message: "The captured payment does not match this registration.",
      };
    }

    const paymentResult = await markRegistrationPaymentPaid(
      linkedRegistration.delegate_id,
      serverOrderId,
      data.paymentId,
      context.userId,
    );
    return { ok: true as const, ...paymentResult };
  });
