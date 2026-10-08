import fs from "node:fs/promises";
import QRCode from "qrcode";
import { generateDelegateTicketPdf } from "../src/lib/ticket-pdf.ts";
const folder = new URL("../artifacts/pass-redesign/", import.meta.url);
await fs.mkdir(folder, { recursive: true });
const details = {
  fullName: "Alexandra Beatrice Chandrasekhar Longlastname",
  college: "Indira Gandhi Institute of Medical Sciences, Patna",
  delegateId: "CRB26-DEMO01",
  registrationType: "Delegate Pass + Events",
  delegatePassIncluded: true,
  selectedEvents: Array.from({ length: 18 }, (_, i) => ({
    name: `Event ${i + 1}: A long purchased event name preserved on the registration snapshot`,
    fee: 299,
  })),
  subtotal: 6581,
  discountAmount: 0,
  amountDue: 6581,
  paymentLabel: "Demo - no charge",
  registrationDate: "7 September 2026",
  festEdition: "2026",
  demo: true,
  qrDataUrl: await QRCode.toDataURL(
    "https://www.cognitoresources.in.net/pass/preview-secure-pass-token",
    {
      width: 720,
      margin: 4,
      errorCorrectionLevel: "M",
    },
  ),
  logoDataUrl:
    "data:image/png;base64," +
    (
      await fs.readFile(new URL("../src/assets/cerebrexia-avatar-royal-384.png", import.meta.url))
    ).toString("base64"),
};
await fs.writeFile(new URL("long-event-list-demo.pdf", folder), generateDelegateTicketPdf(details));
console.log("Long-name/event-list PDF fixture generated. No registration created.");
