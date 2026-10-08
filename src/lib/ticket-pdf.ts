import { jsPDF } from "jspdf";
export type TicketPdfEvent = { name: string; fee: number };
export type DelegateTicketPdfDetails = {
  fullName: string;
  participantCount?: number;
  delegateId: string;
  college: string;
  registrationType: string;
  delegatePassIncluded: boolean;
  selectedEvents: TicketPdfEvent[];
  subtotal: number;
  discountAmount: number;
  amountDue: number;
  paymentLabel: string;
  registrationDate: string;
  festEdition: string;
  qrDataUrl: string;
  logoDataUrl?: string;
  demo: boolean;
  designPreview?: boolean;
};
const WHITE = [245, 242, 237] as const;
const MUTED = [184, 179, 184] as const;
const GOLD = [217, 188, 131] as const;
type Color = readonly [number, number, number];
function pdfText(value: string) {
  return value
    .normalize("NFKC")
    .replaceAll("₹", "INR ")
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function money(value: number) {
  return `INR ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`;
}
/** Fixed one-page artboard. Never paginate a personal entry credential. */
export function generateDelegateTicketPdf(
  details: DelegateTicketPdfDetails,
): Uint8Array<ArrayBuffer> {
  if (
    !/^CRB\d{2}-[A-Z0-9]{6}$/.test(details.delegateId) ||
    !details.qrDataUrl.startsWith("data:image/png;base64,")
  ) {
    throw new Error("A confirmed Delegate ID and QR image are required to create the ticket.");
  }
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: false });
  const preview = details.designPreview === true;
  doc.setProperties({
    title: `CEREBREXIA - ${details.delegateId}`,
    subject: "Personal registration pass",
    author: "CEREBREXIA / IGIMS Patna",
  });
  const text = (
    value: string,
    x: number,
    y: number,
    size = 10,
    color: Color = WHITE,
    bold = false,
  ) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(pdfText(value), x, y);
  };
  const block = (
    value: string,
    x: number,
    y: number,
    width: number,
    maxRows: number,
    preferred: number,
    minimum: number,
    color: Color = WHITE,
    truncate = false,
    maxHeight = Infinity,
  ) => {
    let size = preferred;
    let rows: string[] = [];
    do {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(size);
      rows = doc.splitTextToSize(pdfText(value), width) as string[];
      if ((rows.length <= maxRows && rows.length * size * 0.38 <= maxHeight) || size <= minimum)
        break;
      size -= 0.5;
    } while (size >= minimum);
    if (rows.length > maxRows) {
      if (!truncate)
        throw new Error("These participant details need organiser review before PDF export.");
      rows = rows.slice(0, maxRows);
      rows[maxRows - 1] = rows[maxRows - 1].slice(0, -3) + "...";
    }
    rows.forEach((row, i) => text(row, x, y + i * size * 0.38, size, color));
  };
  doc.setFillColor(10, 10, 14);
  doc.rect(0, 0, 210, 297, "F");
  const frameColor = preview ? ([81, 77, 69] as const) : ([89, 65, 58] as const);
  doc.setDrawColor(frameColor[0], frameColor[1], frameColor[2]);
  doc.setLineWidth(0.3);
  doc.roundedRect(5, 5, 200, 287, 4, 4);
  const accentColor = preview ? GOLD : ([193, 28, 44] as const);
  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(13, 14, 2, 12, "F");
  text("CEREBREXIA", 20, 21, 23, WHITE, true);
  text("IGIMS PATNA / 18-20 DECEMBER 2026", 20, 28, 9, GOLD);
  text(details.demo ? "PREVIEW" : "CONFIRMED", 166, 20, 9, GOLD, true);
  text("PERSONAL PASS", 166, 27, 7.5, MUTED);
  const headingColor = preview ? ([24, 25, 30] as const) : ([32, 16, 24] as const);
  doc.setFillColor(headingColor[0], headingColor[1], headingColor[2]);
  doc.roundedRect(13, 36, 184, 45, 3, 3, "F");
  text(
    details.delegatePassIncluded ? "THE COMPLETE FESTIVAL EXPERIENCE" : "YOUR FESTIVAL, YOUR WAY",
    20,
    45,
    8,
    GOLD,
    true,
  );
  doc.setFont("times", "normal");
  doc.setFontSize(preview ? 32 : 31);
  doc.setTextColor(...WHITE);
  doc.text(
    preview
      ? details.delegatePassIncluded
        ? "Delegate Pass"
        : "Event Pass"
      : details.delegatePassIncluded
        ? "Three days. All yours."
        : "Make it your own.",
    20,
    62,
  );
  text(
    details.demo
      ? "DESIGN DEMO - NOT VALID FOR ENTRY"
      : preview
        ? "PERSONAL FESTIVAL ACCESS / IGIMS PATNA"
        : "Your story begins here.",
    20,
    73,
    10,
    MUTED,
  );
  if (details.logoDataUrl?.startsWith("data:image/")) {
    try {
      doc.addImage(details.logoDataUrl, "PNG", 153, 37, 43, 43, undefined, "FAST");
    } catch {
      text("CRB", 164, 62, 24, GOLD, true);
    }
  }
  const groupBooking = (details.participantCount ?? 1) > 1;
  text(
    groupBooking ? `BOOKING CONTACT / ${details.participantCount} PARTICIPANTS` : "ISSUED TO",
    15,
    90,
    8,
    MUTED,
    true,
  );
  block(details.fullName, 15, 99, 180, 3, 20, 10, WHITE, false, 17);
  block(details.college, 15, 116, 180, 3, 10, 8, MUTED);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(13, 130, 62, 62, 3, 3, "F");
  // Source image includes the full four-module quiet zone, never decorated.
  doc.addImage(details.qrDataUrl, "PNG", 14, 131, 60, 60, undefined, "FAST");
  text(
    details.demo
      ? "DEMO QR / DO NOT ADMIT"
      : groupBooking
        ? "GROUP REFERENCE / ORGANISER REVIEW"
        : "PRESENT QR + VALID ID AT ENTRY",
    13,
    198,
    7,
    GOLD,
    true,
  );
  text("DELEGATE ID", 86, 136, 8, MUTED, true);
  text(details.delegateId, 86, 145, 19, GOLD, true);
  block(details.registrationType, 86, 153, 108, 2, 10, 9);
  text(details.demo ? "DEMO AMOUNT" : "AMOUNT CONFIRMED", 86, 168, 8, MUTED, true);
  text(money(details.amountDue), 86, 178, 20, WHITE, true);
  block(details.paymentLabel, 86, 185, 108, 1, 9, 8, GOLD);
  text(
    `Subtotal ${money(details.subtotal)} / Discount ${money(details.discountAmount)}`,
    86,
    192,
    8,
    MUTED,
  );
  doc.setDrawColor(72, 54, 58);
  doc.line(13, 206, 197, 206);
  text(preview ? "ACCESS INCLUDED IN THIS REGISTRATION" : "YOUR ACCESS", 15, 214, 9, GOLD, true);
  text(
    details.delegatePassIncluded
      ? "Delegate Pass / Opening Night, Star Night & Pro Night"
      : "Selected events only / Pronites not included",
    15,
    221,
    9,
  );
  const events = details.selectedEvents;
  const visible = events.slice(0, 18);
  if (preview) {
    text(`SELECTED-EVENT SUMMARY / ${visible.length} OF ${events.length}`, 15, 230, 8, MUTED, true);
  }
  if (!events.length)
    text("No additional competition events selected.", 15, preview ? 241 : 232, 9, MUTED);
  // Bound summaries, while full purchase snapshots stay available in My Pass.
  visible.forEach((event, i) => {
    const x = 15 + (i < 9 ? 0 : 93);
    const y = (preview ? 240 : 229) + (i % 9) * (preview ? 4.1 : 5.3);
    text(String(i + 1).padStart(2, "0"), x, y, 7, GOLD);
    block(event.name, x + 7, y, 82, 1, 8, 7, MUTED, true);
  });
  text(
    events.length > 18
      ? `+ ${events.length - 18} more. Full event details in My Pass.`
      : "Full event names, entry status and updates: My Pass on the website.",
    15,
    279,
    7,
    MUTED,
  );
  doc.link(13, 274, 184, 8, { url: "https://www.cognitoresources.in.net/profile" });
  doc.setDrawColor(72, 54, 58);
  doc.line(13, 282, 197, 282);
  text(
    groupBooking
      ? "GROUP BOOKING / INDIVIDUAL PARTICIPANT DETAILS REQUIRED BEFORE ENTRY"
      : "PERSONAL / NON-TRANSFERABLE / CARRY VALID COLLEGE OR GOVERNMENT ID",
    15,
    287,
    7,
    GOLD,
  );
  return new Uint8Array(doc.output("arraybuffer"));
}
export function ticketPdfFilename(delegateId: string) {
  if (!/^CRB\d{2}-[A-Z0-9]{6}$/.test(delegateId)) throw new Error("Invalid Delegate ID.");
  return `CEREBREXIA-2026-${delegateId}-Ticket.pdf`;
}
