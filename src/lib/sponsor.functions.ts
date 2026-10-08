import { createHmac } from "node:crypto";

import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP, setResponseHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import { verifySponsorTurnstile } from "@/lib/turnstile.server";

export const sponsorInterests = [
  "title",
  "event",
  "hospitality",
  "media",
  "community",
  "other",
] as const;

export const sponsorBudgetRanges = [
  "under-50000",
  "50000-100000",
  "100000-250000",
  "250000-plus",
  "discuss",
] as const;

const sponsorInquirySchema = z.object({
  organisation: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  workEmail: z.string().trim().email().max(255),
  phone: z
    .string()
    .trim()
    .min(7)
    .max(20)
    .regex(/^\+?[0-9][0-9\s-]{5,18}[0-9]$/, "Enter a valid contact number."),
  interest: z.enum(sponsorInterests),
  budgetRange: z.enum(sponsorBudgetRanges).optional(),
  message: z.string().trim().min(10).max(2000),
  consent: z.literal(true),
  turnstileToken: z.string().trim().min(1).max(2048),
  submissionIntentId: z.string().uuid(),
});

function protectSponsorResponse() {
  setResponseHeaders(
    new Headers({
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
      Vary: "Origin, Sec-Fetch-Site",
    }),
  );
}

function isTrustedWebsiteRequest() {
  const fetchSite = getRequestHeader("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  const source = getRequestHeader("origin") ?? getRequestHeader("referer");
  const targetHost = getRequestHeader("host")?.split(",")[0]?.trim();
  if (!source || !targetHost) return false;

  try {
    const sourceUrl = new URL(source);
    if (sourceUrl.host !== targetHost) return false;
    if (process.env.NODE_ENV === "production") return sourceUrl.protocol === "https:";
    return (
      sourceUrl.protocol === "https:" ||
      sourceUrl.hostname === "localhost" ||
      sourceUrl.hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

function sponsorRequestFingerprint(ip: string) {
  const secret =
    process.env.REGISTRATION_RATE_LIMIT_SECRET ?? process.env.ADMIN_SESSION_SECRET ?? "";
  if (secret.length < 32) {
    throw new Error("Sponsor enquiry security is not configured yet. Please contact us directly.");
  }
  const userAgent = getRequestHeader("user-agent") ?? "unknown";
  return createHmac("sha256", secret).update(`sponsor-inquiry|${ip}|${userAgent}`).digest("hex");
}

function normalizedPhone(value: string) {
  const prefix = value.trim().startsWith("+") ? "+" : "";
  return `${prefix}${value.replace(/\D/g, "")}`;
}

export const submitSponsorInquiry = createServerFn({ method: "POST" })
  .validator(sponsorInquirySchema)
  .handler(async ({ data }) => {
    protectSponsorResponse();
    if (!isTrustedWebsiteRequest()) {
      return { ok: false as const, message: "This enquiry request was rejected." };
    }

    const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    try {
      await verifySponsorTurnstile(data.turnstileToken, ip);
      const fingerprint = sponsorRequestFingerprint(ip);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("submit_sponsor_inquiry", {
        p_organisation: data.organisation,
        p_contact_name: data.contactName,
        p_work_email: data.workEmail.toLowerCase(),
        p_phone: normalizedPhone(data.phone),
        p_interest: data.interest,
        p_budget_range: data.budgetRange ?? "",
        p_message: data.message,
        p_consent: data.consent,
        p_fingerprint: fingerprint,
        p_submission_intent_id: data.submissionIntentId,
      });

      if (error) {
        if (error.message.includes("sponsor_rate_limit")) {
          return {
            ok: false as const,
            message:
              "Too many enquiries were submitted. Please wait 30 minutes or contact us directly.",
          };
        }
        console.error("[Sponsors] Enquiry could not be stored", error.code);
        return {
          ok: false as const,
          message: "Your enquiry could not be submitted. Please use the email or WhatsApp option.",
        };
      }

      return {
        ok: true as const,
        message: "Thank you. Our partnership team will contact you directly.",
      };
    } catch (error) {
      return {
        ok: false as const,
        message:
          error instanceof Error
            ? error.message
            : "Your enquiry could not be submitted. Please try again.",
      };
    }
  });
