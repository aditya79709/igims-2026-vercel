import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import { CEREBREXIA_FEST_EDITION } from "@/config/delegate-registration";
import {
  requireSupabaseAuth,
  type SupabaseAuthClaims,
} from "@/integrations/supabase/auth-middleware";
import {
  parseRegistrationEventSnapshots,
  registrationSubtotal,
  type RegistrationEventSnapshot,
} from "@/lib/registration-event-snapshots";

export const PROFILE_YEAR_OPTIONS = [
  "First Year",
  "Second Year",
  "Third Year",
  "Final Year",
  "Intern",
  "Postgraduate",
  "Other",
] as const;

const profileInputSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120, "Name is too long."),
  college: z
    .string()
    .trim()
    .min(2, "Enter your college or institution.")
    .max(200, "College name is too long."),
  yearOfStudy: z.enum(PROFILE_YEAR_OPTIONS, { message: "Choose your year of study." }),
  city: z.string().trim().min(2, "Enter your city.").max(120, "City name is too long."),
});

const verifiedEmailSchema = z.string().trim().toLowerCase().email().max(255);
const resendConfirmationSchema = z.object({
  delegateId: z
    .string()
    .trim()
    .regex(/^CRB26-[A-Z0-9]{6}$/),
});
const profileColumns =
  "id, email, full_name, profile_image_url, college, year_of_study, city, created_at, updated_at";
const registrationColumns =
  "id, delegate_id, pass_token, booking_intent_id, fest_edition, full_name, phone, college, group_size, registration_type, delegate_pass_included, selected_events, amount_due, discount_amount, payment_method, payment_status, paid_at, confirmation_email_last_requested_at, created_at";

export type ProfileInput = z.infer<typeof profileInputSchema>;

export type AccountIdentity = {
  id: string;
  email: string;
  fullName: string;
  profileImageUrl: string | null;
};

export type CerebrexiaProfile = {
  id: string;
  email: string;
  fullName: string;
  profileImageUrl: string | null;
  college: string;
  yearOfStudy: (typeof PROFILE_YEAR_OPTIONS)[number];
  city: string;
  createdAt: string;
  updatedAt: string;
};

export type ProfileRegistration = {
  groupSize?: number;
  bookingIntentId: string | null;
  delegateId: string | null;
  passToken: string | null;
  festEdition: string;
  fullName: string;
  phone: string | null;
  college: string;
  registrationType: string;
  delegatePassIncluded: boolean;
  selectedEvents: RegistrationEventSnapshot[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  paymentMethod: string;
  paymentStatus: string;
  isDemo: boolean;
  confirmationEmailStatus: string | null;
  confirmationEmailSentAt: string | null;
  confirmationEmailCanResendAt: string | null;
  createdAt: string;
};

export type AccountSnapshot = {
  user: AccountIdentity;
  profile: CerebrexiaProfile | null;
  registration: ProfileRegistration | null;
  registrations: ProfileRegistration[];
};

function protectAccountResponse() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Authorization",
    }),
  );
}

function metadataString(metadata: Record<string, unknown> | undefined, key: string) {
  const value = metadata?.[key];
  return typeof value === "string" ? value.trim() : "";
}

function identityFromClaims(userId: string, claims: SupabaseAuthClaims): AccountIdentity {
  const emailResult = verifiedEmailSchema.safeParse(claims.email);
  if (!emailResult.success) {
    throw Object.assign(new Error("Your signed-in account does not provide a verified email."), {
      statusCode: 401,
    });
  }

  const metadata = claims.user_metadata;
  const fullName =
    metadataString(metadata, "full_name") ||
    metadataString(metadata, "name") ||
    emailResult.data.split("@")[0];
  const imageCandidate =
    metadataString(metadata, "avatar_url") || metadataString(metadata, "picture");
  const profileImageUrl =
    imageCandidate.startsWith("https://") && imageCandidate.length <= 2048 ? imageCandidate : null;

  return { id: userId, email: emailResult.data, fullName, profileImageUrl };
}

function mapProfile(row: {
  id: string;
  email: string;
  full_name: string;
  profile_image_url: string | null;
  college: string;
  year_of_study: string;
  city: string;
  created_at: string;
  updated_at: string;
}): CerebrexiaProfile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    profileImageUrl: row.profile_image_url,
    college: row.college,
    yearOfStudy: row.year_of_study as CerebrexiaProfile["yearOfStudy"],
    city: row.city,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRegistration(
  row: {
    group_size?: number;
    id: string;
    delegate_id: string;
    pass_token: string;
    booking_intent_id: string | null;
    fest_edition: string;
    full_name: string;
    phone: string | null;
    college: string;
    registration_type: string;
    delegate_pass_included: boolean;
    selected_events: unknown;
    amount_due: number;
    discount_amount: number;
    payment_method: string;
    payment_status: string;
    paid_at: string | null;
    confirmation_email_last_requested_at: string | null;
    created_at: string;
  },
  notificationRows: Array<{ status: string; sent_at: string | null }>,
): ProfileRegistration {
  const isDemo = row.payment_status === "test_paid" && row.payment_method === "not_required";
  const passReady = row.payment_status === "paid" || isDemo;
  const selectedEvents = parseRegistrationEventSnapshots(row.selected_events);
  const latestNotification = notificationRows[0] ?? null;
  const lastSent = notificationRows.find((notification) => notification.sent_at)?.sent_at ?? null;
  const cooldownStart = row.confirmation_email_last_requested_at ?? row.paid_at;
  return {
    bookingIntentId: row.booking_intent_id,
    groupSize: row.group_size ?? 1,
    delegateId: passReady ? row.delegate_id : null,
    passToken: passReady ? row.pass_token : null,
    festEdition: row.fest_edition,
    fullName: row.full_name,
    phone: row.phone,
    college: row.college,
    registrationType: row.registration_type,
    delegatePassIncluded: row.delegate_pass_included,
    selectedEvents,
    subtotal: registrationSubtotal(row.amount_due, row.discount_amount),
    discountAmount: row.discount_amount,
    amountDue: row.amount_due,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    isDemo,
    confirmationEmailStatus: passReady ? (latestNotification?.status ?? null) : null,
    confirmationEmailSentAt: passReady ? lastSent : null,
    confirmationEmailCanResendAt:
      row.payment_status === "paid" && cooldownStart
        ? new Date(new Date(cooldownStart).getTime() + 10 * 60_000).toISOString()
        : null,
    createdAt: row.created_at,
  };
}

export const getCurrentAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountSnapshot> => {
    protectAccountResponse();
    const identity = identityFromClaims(context.userId, context.claims);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [profileResult, registrationResult] = await Promise.all([
      context.supabase
        .from("profiles")
        .select(profileColumns)
        .eq("id", context.userId)
        .maybeSingle(),
      supabaseAdmin
        .from("registrations")
        .select(registrationColumns)
        .eq("user_id", context.userId)
        .eq("fest_edition", CEREBREXIA_FEST_EDITION)
        .order("created_at", { ascending: false }),
    ]);

    if (profileResult.error) {
      console.error("[Profile] Unable to read authenticated profile", profileResult.error.code);
      throw new Error("Your profile could not be loaded. Please try again.");
    }
    if (registrationResult.error) {
      console.error(
        "[Profile] Unable to read authenticated registration",
        registrationResult.error.code,
      );
      throw new Error("Your registration status could not be loaded. Please try again.");
    }

    let profileRow = profileResult.data;
    if (profileRow && profileRow.email !== identity.email) {
      const { data: synchronized, error: synchronizeError } = await supabaseAdmin
        .from("profiles")
        .update({ email: identity.email })
        .eq("id", context.userId)
        .select(profileColumns)
        .single();
      if (synchronizeError || !synchronized) {
        console.error(
          "[Profile] Unable to synchronize the verified Google email",
          synchronizeError?.code ?? "unknown",
        );
        throw new Error(
          "Your verified Google email could not be synchronized. Please contact support.",
        );
      }
      profileRow = synchronized;
    }

    const notificationRowsByRegistration = new Map<
      string,
      Array<{ status: string; sent_at: string | null }>
    >();
    const registrationIds = (registrationResult.data ?? []).map((registration) => registration.id);
    if (registrationIds.length) {
      const { data, error } = await supabaseAdmin
        .from("registration_notification_outbox")
        .select("registration_id, status, sent_at")
        .in("registration_id", registrationIds)
        .eq("kind", "delegate_confirmation")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) {
        console.error("[Profile] Unable to read confirmation delivery status", error.code);
      } else {
        for (const notification of data ?? []) {
          const rows = notificationRowsByRegistration.get(notification.registration_id) ?? [];
          rows.push({ status: notification.status, sent_at: notification.sent_at });
          notificationRowsByRegistration.set(notification.registration_id, rows);
        }
      }
    }

    const registrations = (registrationResult.data ?? []).map((registration) =>
      mapRegistration(registration, notificationRowsByRegistration.get(registration.id) ?? []),
    );

    return {
      user: identity,
      profile: profileRow ? mapProfile(profileRow) : null,
      registration: registrations[0] ?? null,
      registrations,
    };
  });

export const resendRegistrationConfirmation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(resendConfirmationSchema)
  .handler(async ({ data, context }) => {
    protectAccountResponse();
    // Validates that the active account still supplies its verified Google email.
    identityFromClaims(context.userId, context.claims);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: jobId, error } = await supabaseAdmin.rpc("request_delegate_confirmation_resend", {
      p_user_id: context.userId,
      p_delegate_id: data.delegateId,
      p_fest_edition: CEREBREXIA_FEST_EDITION,
    });
    if (error || !jobId) {
      if (error?.message.includes("confirmation_resend_rate_limited")) {
        throw new Error("Please wait ten minutes before requesting another confirmation email.");
      }
      if (error?.message.includes("confirmation_resend_not_available")) {
        throw new Error("A confirmed paid registration is required before email can be resent.");
      }
      console.error("[Profile] Unable to request confirmation resend", error?.code ?? "unknown");
      throw new Error("The confirmation email could not be queued. Please try again.");
    }

    try {
      const { dispatchRegistrationNotifications } =
        await import("@/lib/registration-notifications.server");
      const delivery = await dispatchRegistrationNotifications({ jobId, limit: 1 });
      return {
        queued: true,
        delivered: delivery.sent === 1,
        message:
          delivery.sent === 1
            ? "Confirmation email sent."
            : "Confirmation email queued for secure delivery.",
      };
    } catch (deliveryError) {
      console.error(
        "[Profile] Confirmation resend queued; immediate delivery failed",
        deliveryError,
      );
      return {
        queued: true,
        delivered: false,
        message: "Confirmation email queued for secure delivery.",
      };
    }
  });

export const saveCurrentProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(profileInputSchema)
  .handler(async ({ data, context }): Promise<CerebrexiaProfile> => {
    protectAccountResponse();
    const identity = identityFromClaims(context.userId, context.claims);

    const { data: existing, error: readError } = await context.supabase
      .from("profiles")
      .select("id")
      .eq("id", context.userId)
      .maybeSingle();
    if (readError) {
      console.error("[Profile] Unable to check authenticated profile", readError.code);
      throw new Error("Your profile could not be saved. Please try again.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = existing
      ? await supabaseAdmin
          .from("profiles")
          .update({
            email: identity.email,
            full_name: data.fullName,
            college: data.college,
            year_of_study: data.yearOfStudy,
            city: data.city,
          })
          .eq("id", context.userId)
          .select(profileColumns)
          .single()
      : await supabaseAdmin
          .from("profiles")
          .insert({
            id: context.userId,
            email: identity.email,
            full_name: data.fullName,
            profile_image_url: identity.profileImageUrl,
            college: data.college,
            year_of_study: data.yearOfStudy,
            city: data.city,
          })
          .select(profileColumns)
          .single();

    if (result.error || !result.data) {
      console.error("[Profile] Authenticated profile save failed", result.error?.code ?? "unknown");
      if (result.error?.code === "23505") {
        if (existing) {
          throw new Error("This Google email is already linked to another profile.");
        }
        const { data: duplicate } = await context.supabase
          .from("profiles")
          .select(profileColumns)
          .eq("id", context.userId)
          .maybeSingle();
        if (duplicate) return mapProfile(duplicate);
        throw new Error("This Google email is already linked to another profile.");
      }
      throw new Error("Your profile could not be saved. Please try again.");
    }

    return mapProfile(result.data);
  });
