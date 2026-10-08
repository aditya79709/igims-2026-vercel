import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { mapWithConcurrency } from "@/lib/bounded-work";
import { EMAIL_REVIEW_REQUIRED, requiresEmailRetryReview } from "@/lib/email-retry-safety";

import cerebrexiaAvatarDataUrl from "@/assets/cerebrexia-avatar-royal-384.png?inline";
import { PASS_QR_OPTIONS } from "@/lib/pass-presentation";
import { canonicalPassUrl } from "@/lib/pass-url";

import type { Json, Tables } from "@/integrations/supabase/types";
import {
  renderAdminRegistrationEmail,
  renderDelegateConfirmationEmail,
  retryDelayMilliseconds,
} from "@/lib/registration-email";
import {
  parseRegistrationEventSnapshots,
  registrationSubtotal,
} from "@/lib/registration-event-snapshots";
import { generateDelegateTicketPdf, ticketPdfFilename } from "@/lib/ticket-pdf";

const RESEND_API_URL = "https://api.resend.com/emails";
const PROVIDER_TIMEOUT_MS = 12_000;
const QR_CONTENT_ID = "cerebrexia-delegate-pass-qr";

type NotificationJob = Tables<"registration_notification_outbox">;
type EmailAttachment = {
  content: string;
  filename: string;
  content_id?: string;
  content_type?: string;
};
type EmailPayload = {
  from: string;
  to: string[];
  reply_to?: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
};

type RegistrationForEmail = Pick<
  Tables<"registrations">,
  | "id"
  | "user_id"
  | "delegate_id"
  | "pass_token"
  | "fest_edition"
  | "full_name"
  | "group_size"
  | "email"
  | "phone"
  | "college"
  | "registration_type"
  | "delegate_pass_included"
  | "selected_events"
  | "amount_due"
  | "discount_amount"
  | "promo_code"
  | "payment_method"
  | "payment_status"
  | "paid_at"
  | "razorpay_payment_id"
  | "created_at"
>;

function environmentEmailConfiguration() {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.EMAIL_FROM?.trim() ?? "";
  const replyTo = process.env.EMAIL_REPLY_TO?.trim() ?? "";
  const supportEmail = (
    process.env.SUPPORT_EMAIL?.trim() ||
    replyTo ||
    extractEmail(from)
  ).toLowerCase();
  const siteUrl = normalizedSiteUrl(process.env.PUBLIC_SITE_URL);
  const adminRecipients = parseEmailList(process.env.ADMIN_NOTIFICATION_EMAILS);
  const missing = [] as string[];
  if (!apiKey) missing.push("RESEND_API_KEY");
  if (!from || !extractEmail(from)) missing.push("EMAIL_FROM");
  if (!supportEmail) missing.push("SUPPORT_EMAIL");

  return { apiKey, from, replyTo, supportEmail, siteUrl, adminRecipients, missing };
}

function normalizedSiteUrl(value: string | undefined) {
  const fallback = "https://www.cognitoresources.in.net";
  try {
    const url = new URL(value?.trim() || fallback);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      return fallback;
    }
    return url.origin;
  } catch {
    return fallback;
  }
}

function extractEmail(value: string) {
  const angleMatch = value.match(/<([^<>]+)>/);
  const candidate = (angleMatch?.[1] ?? value).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate) ? candidate : "";
}

function parseEmailList(value: string | undefined) {
  return [...new Set((value ?? "").split(",").map(extractEmail).filter(Boolean))].slice(0, 50);
}

function payloadFromJson(value: Json | null): EmailPayload | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  const payload = value as Record<string, unknown>;
  if (
    typeof payload.from !== "string" ||
    !Array.isArray(payload.to) ||
    !payload.to.every((item) => typeof item === "string") ||
    typeof payload.subject !== "string" ||
    typeof payload.html !== "string" ||
    typeof payload.text !== "string"
  ) {
    return null;
  }
  return value as unknown as EmailPayload;
}

async function registrationAndProfile(registrationId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: registration, error } = await supabaseAdmin
    .from("registrations")
    .select(
      "id, user_id, delegate_id, pass_token, fest_edition, full_name, group_size, email, phone, college, registration_type, delegate_pass_included, selected_events, amount_due, discount_amount, promo_code, payment_method, payment_status, paid_at, razorpay_payment_id, created_at",
    )
    .eq("id", registrationId)
    .maybeSingle();
  if (error || !registration) throw new Error("The registration could not be loaded for delivery.");

  const typedRegistration = registration as RegistrationForEmail;
  if (!typedRegistration.user_id) return { registration: typedRegistration, profile: null };

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("email, full_name, college, year_of_study, city")
    .eq("id", typedRegistration.user_id)
    .maybeSingle();
  if (profileError) throw new Error("The verified delegate profile could not be loaded.");
  return { registration: typedRegistration, profile };
}

function paymentReference(registration: RegistrationForEmail) {
  if (registration.razorpay_payment_id) return registration.razorpay_payment_id;
  if (registration.payment_method === "cash") return "Cash payment confirmed by organiser";
  if (registration.payment_status === "test_paid") return "Organiser-authorised demo coupon";
  if (
    registration.payment_status === "paid" &&
    registration.payment_method === "not_required" &&
    registration.amount_due === 0
  ) {
    return `Complimentary coupon${registration.promo_code ? ` (${registration.promo_code})` : ""}`;
  }
  return "No-charge registration confirmed";
}

function isDeliverableRegistration(registration: RegistrationForEmail, job: NotificationJob) {
  if (registration.payment_status === "paid") return true;
  return (
    registration.payment_status === "test_paid" &&
    registration.payment_method === "not_required" &&
    job.source === "demo_coupon"
  );
}

async function createPayload(job: NotificationJob): Promise<EmailPayload> {
  const configuration = environmentEmailConfiguration();
  const { registration, profile } = await registrationAndProfile(job.registration_id);
  if (!isDeliverableRegistration(registration, job)) {
    throw Object.assign(new Error("The registration is no longer active."), { cancelled: true });
  }

  const demo = registration.payment_status === "test_paid";
  const complimentary =
    registration.payment_status === "paid" &&
    registration.payment_method === "not_required" &&
    registration.amount_due === 0 &&
    registration.discount_amount > 0;
  const selectedEvents = parseRegistrationEventSnapshots(registration.selected_events);
  const subtotal = registrationSubtotal(registration.amount_due, registration.discount_amount);
  const replyTo = configuration.replyTo ? [configuration.replyTo] : undefined;
  const reference = paymentReference(registration);
  if (job.kind === "delegate_confirmation") {
    if (!profile?.email || !registration.user_id) {
      throw new Error("A verified Google email is required before confirmation can be delivered.");
    }
    const passUrl = canonicalPassUrl(registration.pass_token);
    const qrImage = await QRCode.toBuffer(passUrl, {
      type: "png",
      ...PASS_QR_OPTIONS,
    });
    const registrationDate = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(registration.paid_at ?? registration.created_at));
    const ticketFilename = ticketPdfFilename(registration.delegate_id);
    const ticketPdf = generateDelegateTicketPdf({
      fullName: registration.full_name,
      delegateId: registration.delegate_id,
      college: registration.college,
      participantCount: registration.group_size,
      registrationType: registration.registration_type,
      delegatePassIncluded: registration.delegate_pass_included,
      selectedEvents,
      subtotal,
      discountAmount: registration.discount_amount,
      amountDue: registration.amount_due,
      paymentLabel: demo
        ? "Demo - no charge"
        : complimentary
          ? "Complimentary"
          : registration.payment_method === "cash"
            ? "Cash confirmed"
            : "Online payment verified",
      registrationDate,
      festEdition: registration.fest_edition,
      qrDataUrl: `data:image/png;base64,${qrImage.toString("base64")}`,
      logoDataUrl: cerebrexiaAvatarDataUrl,
      demo,
    });
    const email = renderDelegateConfirmationEmail({
      fullName: registration.full_name,
      delegateId: registration.delegate_id,
      registrationType: registration.registration_type,
      delegatePassIncluded: registration.delegate_pass_included,
      amount: registration.amount_due,
      subtotal,
      discountAmount: registration.discount_amount,
      selectedEvents,
      demo,
      complimentary,
      paymentReference: reference,
      registrationDate,
      qrCid: QR_CONTENT_ID,
      passUrl,
      profileUrl: new URL("/profile", configuration.siteUrl).toString(),
      supportEmail: configuration.supportEmail,
      ticketFilename,
    });
    return {
      from: configuration.from,
      to: [profile.email.toLowerCase()],
      reply_to: replyTo,
      ...email,
      attachments: [
        {
          content: qrImage.toString("base64"),
          filename: `CEREBREXIA-2026-${registration.delegate_id}-QR.png`,
          content_id: QR_CONTENT_ID,
          content_type: "image/png",
        },
        {
          content: Buffer.from(ticketPdf).toString("base64"),
          filename: ticketFilename,
          content_type: "application/pdf",
        },
      ],
    };
  }

  if (!configuration.adminRecipients.length) {
    throw new Error("ADMIN_NOTIFICATION_EMAILS is not configured.");
  }
  const email = renderAdminRegistrationEmail({
    fullName: registration.full_name,
    verifiedEmail: profile?.email ?? registration.email,
    phone: registration.phone ?? "Not available",
    college: registration.college,
    yearOfStudy: profile?.year_of_study ?? "Not available",
    city: profile?.city ?? "Not available",
    delegateId: registration.delegate_id,
    registrationType: registration.registration_type,
    delegatePassIncluded: registration.delegate_pass_included,
    amount: registration.amount_due,
    subtotal,
    discountAmount: registration.discount_amount,
    selectedEvents,
    demo,
    complimentary,
    paymentReference: reference,
    registrationDate: new Intl.DateTimeFormat("en-IN", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(registration.paid_at ?? registration.created_at)),
    status: demo
      ? "Demo confirmed — not valid for entry"
      : complimentary
        ? "Confirmed — complimentary coupon"
        : "Confirmed",
    adminUrl: new URL(
      `/cerebrexia-ops?registration=${encodeURIComponent(registration.delegate_id)}`,
      configuration.siteUrl,
    ).toString(),
    supportEmail: configuration.supportEmail,
  });
  return {
    from: configuration.from,
    to: configuration.adminRecipients,
    reply_to: replyTo,
    ...email,
  };
}

async function sendEmail(payload: EmailPayload, idempotencyKey: string) {
  const configuration = environmentEmailConfiguration();
  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${configuration.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  const responseText = await response.text();
  let responseBody: { id?: string; message?: string } = {};
  try {
    responseBody = JSON.parse(responseText) as typeof responseBody;
  } catch {
    // Provider gateways occasionally return plain text. Never persist the body.
  }
  if (!response.ok || !responseBody.id) {
    throw new Error(
      `Email provider rejected delivery (${response.status})${responseBody.message ? `: ${responseBody.message}` : "."}`,
    );
  }
  return responseBody.id;
}

async function updateClaimedJob(job: NotificationJob, values: Partial<NotificationJob>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: updated, error } = await supabaseAdmin
    .from("registration_notification_outbox")
    .update(values)
    .eq("id", job.id)
    .eq("status", "processing")
    .eq("processing_token", job.processing_token ?? "")
    .select("id")
    .abortSignal(AbortSignal.timeout(8000))
    .maybeSingle();
  if (error || !updated) throw new Error("The notification delivery state could not be saved.");
}

async function processJob(job: NotificationJob) {
  try {
    const { registration } = await registrationAndProfile(job.registration_id);
    if (!isDeliverableRegistration(registration, job)) {
      await updateClaimedJob(job, {
        status: "cancelled",
        processing_token: null,
        locked_at: null,
        last_error: "Registration is not active; delivery cancelled.",
      });
      return "cancelled" as const;
    }

    if (requiresEmailRetryReview(job)) {
      await updateClaimedJob(job, {
        status: "failed",
        processing_token: null,
        locked_at: null,
        attempt_count: job.max_attempts,
        last_error: EMAIL_REVIEW_REQUIRED,
      });
      return "failed" as const;
    }

    let payload = payloadFromJson(job.delivery_payload);
    if (!payload) {
      payload = await createPayload(job);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: claimed, error } = await supabaseAdmin
        .from("registration_notification_outbox")
        .update({ delivery_payload: payload as unknown as Json })
        .eq("id", job.id)
        .eq("status", "processing")
        .eq("processing_token", job.processing_token ?? "")
        .select("id")
        .maybeSingle();
      if (error || !claimed) throw new Error("The secure email snapshot could not be saved.");
    }

    // Recheck immediately before the provider call so a concurrent refund
    // invalidates queued work rather than sending a fresh confirmation.
    const { registration: rechecked } = await registrationAndProfile(job.registration_id);
    if (!isDeliverableRegistration(rechecked, job)) {
      await updateClaimedJob(job, {
        status: "cancelled",
        processing_token: null,
        locked_at: null,
        last_error: "Registration was cancelled or refunded before delivery.",
      });
      return "cancelled" as const;
    }

    if (!job.provider_first_attempt_at) {
      const firstAttempt = new Date().toISOString();
      await updateClaimedJob(job, { provider_first_attempt_at: firstAttempt });
      job.provider_first_attempt_at = firstAttempt;
    }
    const providerMessageId = await sendEmail(payload, job.dedupe_key);
    await updateClaimedJob(job, {
      status: "sent",
      processing_token: null,
      locked_at: null,
      provider_message_id: providerMessageId,
      last_error: null,
      sent_at: new Date().toISOString(),
    });
    return "sent" as const;
  } catch (error) {
    const message =
      error instanceof Error ? error.message.slice(0, 1000) : "Email delivery failed.";
    const cancelled = Boolean(error && typeof error === "object" && "cancelled" in error);
    await updateClaimedJob(job, {
      status: cancelled ? "cancelled" : "failed",
      processing_token: null,
      locked_at: null,
      last_error: message,
      next_attempt_at: new Date(
        Date.now() + retryDelayMilliseconds(job.attempt_count),
      ).toISOString(),
    });
    console.error("[Notification] Delivery failed", job.id, message);
    return cancelled ? ("cancelled" as const) : ("failed" as const);
  }
}

export async function ensureRegistrationNotificationJobs(registrationId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("ensure_registration_notification_jobs", {
    p_registration_id: registrationId,
  });
  if (error) throw new Error("The confirmation delivery jobs could not be prepared.");
}

export async function dispatchRegistrationNotifications(options?: {
  registrationId?: string;
  jobId?: string;
  limit?: number;
}) {
  const configuration = environmentEmailConfiguration();
  if (configuration.missing.length) {
    console.error(`[Notification] Delivery is not configured: ${configuration.missing.join(", ")}`);
    return {
      claimed: 0,
      sent: 0,
      failed: 0,
      cancelled: 0,
      configurationMissing: configuration.missing,
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const processingToken = randomUUID();
  const { data, error } = await supabaseAdmin.rpc("claim_registration_notification_jobs", {
    p_processing_token: processingToken,
    p_limit: Math.max(1, Math.min(25, Math.trunc(options?.limit ?? 2))),
    p_registration_id: options?.registrationId ?? null,
    p_job_id: options?.jobId ?? null,
  });
  if (error) throw new Error("Notification jobs could not be claimed.");
  const jobs = (data ?? []) as NotificationJob[];
  const results = await mapWithConcurrency(jobs, 2, processJob);
  return {
    claimed: jobs.length,
    sent: results.filter((result) => result === "sent").length,
    failed: results.filter((result) => result === "failed").length,
    cancelled: results.filter((result) => result === "cancelled").length,
    configurationMissing: [] as string[],
  };
}

export async function prepareAndDispatchRegistrationNotifications(registrationId: string) {
  await ensureRegistrationNotificationJobs(registrationId);
  return dispatchRegistrationNotifications({ registrationId });
}
