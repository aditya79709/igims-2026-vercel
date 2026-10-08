import QRCode from "qrcode";
import { canonicalPassUrl } from "@/lib/pass-url";

import cerebrexiaAvatarDataUrl from "@/assets/cerebrexia-avatar-royal-384.png?inline";
import { passCanDisplayQr, PASS_QR_OPTIONS } from "@/lib/pass-presentation";

import type { ProfileRegistration } from "@/lib/profile.functions";
import {
  generateDelegateTicketPdf,
  ticketPdfFilename,
  type DelegateTicketPdfDetails,
} from "@/lib/ticket-pdf";

function requireConfirmedPass(registration: ProfileRegistration) {
  if (!passCanDisplayQr(registration) || !registration.delegateId || !registration.passToken) {
    throw new Error("This ticket is still locked until the registration is confirmed.");
  }
  return {
    delegateId: registration.delegateId,
    passUrl: canonicalPassUrl(registration.passToken),
  };
}

function paymentLabel(registration: ProfileRegistration) {
  if (registration.isDemo) return "Demo - no charge";
  if (registration.amountDue === 0) return "Complimentary";
  if (registration.paymentMethod === "cash") return "Cash confirmed";
  return "Online payment verified";
}

async function pdfForRegistration(registration: ProfileRegistration) {
  const { delegateId, passUrl } = requireConfirmedPass(registration);
  const qrDataUrl = await QRCode.toDataURL(passUrl, PASS_QR_OPTIONS);
  const details: DelegateTicketPdfDetails = {
    fullName: registration.fullName,
    participantCount: registration.groupSize ?? 1,
    delegateId,
    college: registration.college,
    registrationType: registration.registrationType,
    delegatePassIncluded: registration.delegatePassIncluded,
    selectedEvents: registration.selectedEvents,
    subtotal: registration.subtotal,
    discountAmount: registration.discountAmount,
    amountDue: registration.amountDue,
    paymentLabel: paymentLabel(registration),
    registrationDate: new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeZone: "Asia/Kolkata",
    }).format(new Date(registration.createdAt)),
    festEdition: registration.festEdition,
    qrDataUrl,
    logoDataUrl: cerebrexiaAvatarDataUrl,
    demo: registration.isDemo,
    designPreview: import.meta.env.DEV,
  };
  return {
    bytes: generateDelegateTicketPdf(details),
    filename: ticketPdfFilename(delegateId),
    passUrl,
  };
}

export async function downloadDelegateTicketPdf(registration: ProfileRegistration) {
  const { bytes, filename } = await pdfForRegistration(registration);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export async function shareDelegateTicket(registration: ProfileRegistration) {
  const { bytes, filename, passUrl } = await pdfForRegistration(registration);
  const message = `My CEREBREXIA 2026 ticket (${registration.delegateId}).`;
  const file = new File([bytes], filename, { type: "application/pdf" });

  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({
      title: "CEREBREXIA 2026 Delegate Ticket",
      text: message,
      files: [file],
    });
    return "Ticket shared.";
  }
  if (navigator.share) {
    await navigator.share({
      title: "CEREBREXIA 2026 Delegate Ticket",
      text: message,
      url: passUrl,
    });
    return "Secure pass link shared.";
  }
  await navigator.clipboard.writeText(passUrl);
  return "Secure pass link copied.";
}
