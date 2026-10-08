import type { RegistrationEventSnapshot } from "@/lib/registration-event-snapshots";

export const DELEGATE_CONFIRMATION_SUBJECT = "CEREBREXIA 2026 Delegate Registration Confirmed";
export const ADMIN_REGISTRATION_SUBJECT = "New Confirmed Delegate Registration — CEREBREXIA 2026";
export const DEMO_REGISTRATION_SUBJECT = "[DEMO] CEREBREXIA Registration Test";
export const EVENT_DATES = "December 18–20, 2026";
export const EVENT_VENUE =
  "Indira Gandhi Institute of Medical Sciences (IGIMS), Sheikhpura, Patna – 800014, Bihar, India";
export const QR_ENTRY_INSTRUCTION =
  "Keep this QR code ready at the registration desk and event entry points. The pass is personal, non-transferable and may be verified with a valid identity card.";
export const DEMO_ENTRY_INSTRUCTION =
  "DEMO PASS — NOT VALID FOR ENTRY. This QR tests the registration workflow only. Do not admit this delegate.";

const benefits = [
  "General audience access across all three CEREBREXIA 2026 days",
  "Access to official fest transportation services, subject to announced routes",
  "Eligibility to apply for accommodation",
  "Opening Night, Star Night and Pro Night, subject to security and venue capacity",
  "Eligibility for official CEREBREXIA goodies",
  "A personalised Delegate ID and secure QR entry pass",
];

export type DelegateEmailDetails = {
  fullName: string;
  delegateId: string;
  registrationType: string;
  delegatePassIncluded: boolean;
  amount: number;
  subtotal: number;
  discountAmount: number;
  selectedEvents: RegistrationEventSnapshot[];
  demo: boolean;
  complimentary: boolean;
  paymentReference: string;
  registrationDate: string;
  qrCid: string;
  passUrl: string;
  profileUrl: string;
  supportEmail: string;
  ticketFilename?: string;
};

export type AdminEmailDetails = {
  fullName: string;
  verifiedEmail: string;
  phone: string;
  college: string;
  yearOfStudy: string;
  city: string;
  delegateId: string;
  registrationType: string;
  delegatePassIncluded: boolean;
  amount: number;
  subtotal: number;
  discountAmount: number;
  selectedEvents: RegistrationEventSnapshot[];
  demo: boolean;
  complimentary: boolean;
  paymentReference: string;
  registrationDate: string;
  status: string;
  adminUrl: string;
  supportEmail: string;
};

export function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return replacements[character] ?? character;
  });
}

export function formatRegistrationAmount(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function securePassUrl(siteUrl: string, passToken: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(passToken)
  ) {
    throw new Error("The secure pass token is invalid.");
  }
  return new URL(`/pass/${passToken}`, siteUrl).toString();
}

export function retryDelayMilliseconds(attemptCount: number) {
  const scheduleMinutes = [1, 5, 30, 120, 480];
  const index = Math.max(0, Math.min(attemptCount - 1, scheduleMinutes.length - 1));
  return scheduleMinutes[index] * 60_000;
}

function emailShell(content: string, supportEmail: string, preheader: string) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#090909;color:#f5f0e6;font-family:Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">${escapeEmailHtml(preheader)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090909;padding:24px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#141414;border:1px solid #34302a;border-radius:18px;overflow:hidden">
          <tr><td style="padding:28px 32px;background:linear-gradient(135deg,#251b0d,#111);border-bottom:1px solid #5a421f">
            <div style="color:#d7a84c;font-size:12px;letter-spacing:3px;font-weight:700">IGIMS PATNA · DECEMBER 2026</div>
            <div style="margin-top:8px;color:#fff;font-family:Georgia,serif;font-size:34px">CEREBREXIA 2026</div>
          </td></tr>
          <tr><td style="padding:32px">${content}</td></tr>
          <tr><td style="padding:20px 32px;border-top:1px solid #34302a;color:#aaa;font-size:12px;line-height:1.6">
            Official support: <a href="mailto:${escapeEmailHtml(supportEmail)}" style="color:#d7a84c">${escapeEmailHtml(supportEmail)}</a><br>
            This transactional message contains no payment credentials or banking details.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

export function renderDelegateConfirmationEmail(details: DelegateEmailDetails) {
  const name = escapeEmailHtml(details.fullName);
  const delegateId = escapeEmailHtml(details.delegateId);
  const rawRegistrationType = details.registrationType || "Three-Day Delegate Pass";
  const registrationType = escapeEmailHtml(rawRegistrationType);
  const delegatePassIncluded = details.delegatePassIncluded !== false;
  const idLabel = "Delegate ID";
  const paymentReference = escapeEmailHtml(details.paymentReference);
  const registrationDate = escapeEmailHtml(details.registrationDate);
  const passUrl = escapeEmailHtml(details.passUrl);
  const profileUrl = escapeEmailHtml(details.profileUrl);
  const amount = escapeEmailHtml(formatRegistrationAmount(details.amount));
  const subtotal = escapeEmailHtml(formatRegistrationAmount(details.subtotal));
  const discount = escapeEmailHtml(formatRegistrationAmount(details.discountAmount));
  const subject = details.demo ? DEMO_REGISTRATION_SUBJECT : DELEGATE_CONFIRMATION_SUBJECT;
  const entryInstruction = details.demo ? DEMO_ENTRY_INSTRUCTION : QR_ENTRY_INSTRUCTION;
  const benefitsHtml = delegatePassIncluded
    ? benefits
        .map((benefit) => `<li style="margin:0 0 8px">${escapeEmailHtml(benefit)}</li>`)
        .join("")
    : "";
  const benefitsText = delegatePassIncluded
    ? `\nThree-Day Delegate Pass includes:\n${benefits.map((benefit) => `- ${benefit}`).join("\n")}`
    : "";
  const eventsHtml = details.selectedEvents.length
    ? details.selectedEvents
        .map(
          (event) =>
            `<li style="margin:0 0 8px">${escapeEmailHtml(event.name)} · ${escapeEmailHtml(formatRegistrationAmount(event.fee))}</li>`,
        )
        .join("")
    : '<li style="margin:0 0 8px">No event add-ons selected</li>';
  const eventsText = details.selectedEvents.length
    ? details.selectedEvents
        .map((event) => `- ${event.name} · ${formatRegistrationAmount(event.fee)}`)
        .join("\n")
    : "- No event add-ons selected";
  const demoBanner = details.demo
    ? '<div style="margin:0 0 22px;padding:14px;border:1px solid #d7a84c;background:#2a1d08;color:#ffd889;text-align:center;font-weight:800;letter-spacing:2px">DEMO PASS — NOT VALID FOR ENTRY</div>'
    : "";
  const ticketFilename = escapeEmailHtml(
    details.ticketFilename || `CEREBREXIA-2026-${details.delegateId}-Ticket.pdf`,
  );

  const html = emailShell(
    `${demoBanner}<h1 style="margin:0;color:#fff;font-family:Georgia,serif;font-size:30px;line-height:1.2">${details.demo ? "Registration demo completed" : `${registrationType} confirmed`}</h1>
    <p style="margin:18px 0 0;color:#d8d2c7;line-height:1.7">Hello ${name}, ${details.demo ? "your organiser-authorised demo registration completed successfully. This pass tests the workflow and cannot be used for admission." : details.complimentary ? `your complimentary registration has been confirmed securely and your personal CEREBREXIA 2026 ${registrationType} is ready.` : `your payment has been verified successfully and your personal CEREBREXIA 2026 ${registrationType} is ready.`}</p>
    <div style="margin:22px 0;padding:18px;border:1px solid #5a421f;border-radius:12px;background:#20180d;text-align:center">
      <div style="color:#d7a84c;font-size:11px;font-weight:800;letter-spacing:2px">YOUR CLEAN TICKET PDF IS ATTACHED</div>
      <div style="margin-top:8px;color:#fff;font-size:16px;font-weight:700;word-break:break-word">${ticketFilename}</div>
      <p style="margin:8px 0 0;color:#cfc7b9;font-size:12px;line-height:1.6">Download the PDF attachment first and keep it available offline for the registration desk.</p>
      <a href="${profileUrl}" style="display:inline-block;margin-top:14px;padding:13px 20px;border-radius:8px;background:#d7a84c;color:#111;text-decoration:none;font-weight:700">Open Profile to View, Download or Share</a>
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;background:#0c0c0c;border:1px solid #34302a;border-radius:12px">
      <tr><td style="padding:18px;color:#aaa;font-size:12px">${idLabel.toUpperCase()}<br><strong style="color:#d7a84c;font-size:21px">${delegateId}</strong></td></tr>
      <tr><td style="padding:0 18px 8px;color:#aaa;font-size:12px">REGISTRATION PRODUCT<br><strong style="color:#fff;font-size:15px">${registrationType}</strong></td></tr>
      <tr><td style="padding:0 18px 8px;color:#aaa;font-size:12px">ORIGINAL SUBTOTAL<br><strong style="color:#fff;font-size:15px">${subtotal}</strong></td></tr>
      <tr><td style="padding:0 18px 8px;color:#aaa;font-size:12px">DISCOUNT<br><strong style="color:#fff;font-size:15px">−${discount}</strong></td></tr>
      <tr><td style="padding:0 18px 18px;color:#aaa;font-size:12px">FINAL AMOUNT<br><strong style="color:#fff;font-size:15px">${amount}</strong><br><span style="font-family:monospace;color:#cfc7b9">${paymentReference}</span></td></tr>
      <tr><td style="padding:0 18px 18px;color:#aaa;font-size:12px">REGISTRATION DATE<br><strong style="color:#fff;font-size:15px">${registrationDate}</strong></td></tr>
    </table>
    <div style="text-align:center;margin:28px 0">
      <div style="color:#aaa;font-size:11px;letter-spacing:2px">${details.demo ? "DEMO QR · DO NOT ADMIT" : "YOUR UNIQUE ENTRY QR"}</div>
      <img src="cid:${escapeEmailHtml(details.qrCid)}" width="260" height="260" alt="CEREBREXIA 2026 ${details.demo ? "demo" : "Delegate Pass"} QR code" style="display:block;width:260px;height:260px;margin:14px auto;background:#fff;border:12px solid #fff;border-radius:12px">
      <p style="margin:10px auto;max-width:520px;color:#fff;font-weight:700;line-height:1.6">${escapeEmailHtml(entryInstruction)}</p>
      <p style="color:#aaa;font-size:12px;line-height:1.6">The QR image is attached to this email for download. It can also be opened securely from your Profile.</p>
      <a href="${profileUrl}" style="display:inline-block;margin-top:8px;padding:13px 20px;border-radius:8px;background:#d7a84c;color:#111;text-decoration:none;font-weight:700">View Pass in Profile</a>
      <p style="margin:12px 0 0;font-size:12px"><a href="${passUrl}" style="color:#d7a84c">Open secure pass validation link</a></p>
    </div>
    <h2 style="margin:28px 0 8px;color:#fff;font-family:Georgia,serif;font-size:21px">Event details</h2>
    <p style="margin:0;color:#d8d2c7;line-height:1.7"><strong>Dates:</strong> ${escapeEmailHtml(EVENT_DATES)}<br><strong>Venue:</strong> ${escapeEmailHtml(EVENT_VENUE)}</p>
    <h2 style="margin:28px 0 8px;color:#fff;font-family:Georgia,serif;font-size:21px">Selected event participation</h2>
    <ul style="margin:0;padding-left:20px;color:#d8d2c7;line-height:1.6">${eventsHtml}</ul>
    ${delegatePassIncluded ? `<h2 style="margin:28px 0 8px;color:#fff;font-family:Georgia,serif;font-size:21px">Three-Day Delegate Pass includes</h2><ul style="margin:0;padding-left:20px;color:#d8d2c7;line-height:1.6">${benefitsHtml}</ul>` : ""}
    <p style="margin:26px 0 0;padding:16px;border-left:3px solid #d7a84c;background:#0c0c0c;color:#d8d2c7;line-height:1.7">${details.demo ? `<strong>${escapeEmailHtml(DEMO_ENTRY_INSTRUCTION)}</strong>` : "<strong>Identity check:</strong> Carry a valid college ID or government-issued identity card to registration and event entry points."}</p>`,
    details.supportEmail,
    details.demo
      ? "Your CEREBREXIA demo registration test is ready and is not valid for entry."
      : `Your secure CEREBREXIA 2026 ${rawRegistrationType} is ready.`,
  );

  const text = `${subject}

Hello ${details.fullName},

${details.demo ? "Your organiser-authorised demo registration completed. It is not valid for entry." : details.complimentary ? "Your complimentary registration was confirmed securely." : "Your payment was verified successfully."}
${idLabel}: ${details.delegateId}
Registration product: ${rawRegistrationType}
Original subtotal: ${formatRegistrationAmount(details.subtotal)}
Discount: ${formatRegistrationAmount(details.discountAmount)}
Final amount: ${formatRegistrationAmount(details.amount)}
Payment reference: ${details.paymentReference}
Registration date: ${details.registrationDate}

Dates: ${EVENT_DATES}
Venue: ${EVENT_VENUE}

Selected event participation:
${eventsText}

${benefitsText}

${entryInstruction}
The unique QR-code image is attached to this email.
Your print-ready ticket PDF is attached as: ${details.ticketFilename || `CEREBREXIA-2026-${details.delegateId}-Ticket.pdf`}

View, download or share your pass: ${details.profileUrl}
Secure pass link: ${details.passUrl}

Carry a valid college ID or government-issued identity card.
Support: ${details.supportEmail}`;

  return { subject, html, text };
}

export function renderAdminRegistrationEmail(details: AdminEmailDetails) {
  const subject = details.demo ? DEMO_REGISTRATION_SUBJECT : ADMIN_REGISTRATION_SUBJECT;
  const registrationType = details.registrationType || "Three-Day Delegate Pass";
  const delegatePassIncluded = details.delegatePassIncluded !== false;
  const idLabel = "Delegate ID";
  const selectedEvents = details.selectedEvents.length
    ? details.selectedEvents
        .map((event) => `${event.name} (${formatRegistrationAmount(event.fee)})`)
        .join(", ")
    : "No event add-ons selected";
  const rows: Array<[string, string]> = [
    ["Delegate", details.fullName],
    ["Verified email", details.verifiedEmail],
    ["Confirmed mobile number", details.phone],
    ["College / institution", details.college],
    ["Year of study", details.yearOfStudy],
    ["City", details.city],
    [idLabel, details.delegateId],
    ["Registration type", registrationType],
    ["Three-Day Delegate Pass", delegatePassIncluded ? "Included" : "Not selected"],
    ["Selected events", selectedEvents],
    ["Original subtotal", formatRegistrationAmount(details.subtotal)],
    ["Discount", formatRegistrationAmount(details.discountAmount)],
    ["Final amount", formatRegistrationAmount(details.amount)],
    ["Payment reference", details.paymentReference],
    ["Registration date and time", details.registrationDate],
    ["Registration status", details.status],
  ];
  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 12px;border-bottom:1px solid #292929;color:#aaa;font-size:12px;vertical-align:top">${escapeEmailHtml(label)}</td><td style="padding:10px 12px;border-bottom:1px solid #292929;color:#fff;font-size:13px;word-break:break-word">${escapeEmailHtml(value)}</td></tr>`,
    )
    .join("");
  const html = emailShell(
    `${details.demo ? '<div style="margin:0 0 22px;padding:14px;border:1px solid #d7a84c;background:#2a1d08;color:#ffd889;text-align:center;font-weight:800;letter-spacing:2px">DEMO PASS — NOT VALID FOR ENTRY</div>' : ""}<h1 style="margin:0;color:#fff;font-family:Georgia,serif;font-size:28px;line-height:1.25">${escapeEmailHtml(subject)}</h1>
    <p style="margin:16px 0 22px;color:#d8d2c7;line-height:1.7">${details.demo ? "An organiser-authorised demo registration completed. This record and QR must not be accepted for admission." : details.complimentary ? "A complimentary registration was confirmed through a server-validated 100 percent coupon." : "A new confirmed registration has completed the secure server verification flow."}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0c0c0c;border:1px solid #34302a;border-radius:12px;overflow:hidden">${rowsHtml}</table>
    <a href="${escapeEmailHtml(details.adminUrl)}" style="display:inline-block;margin-top:24px;padding:13px 20px;border-radius:8px;background:#d7a84c;color:#111;text-decoration:none;font-weight:700">View registration securely in Admin</a>`,
    details.supportEmail,
    details.demo
      ? "A CEREBREXIA organiser demo registration completed."
      : "A new verified CEREBREXIA registration is ready for review.",
  );
  const text = `${subject}

${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}

${details.demo ? DEMO_ENTRY_INSTRUCTION : ""}

Secure admin link: ${details.adminUrl}
Support: ${details.supportEmail}`;
  return { subject, html, text };
}
