import test from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import { BinaryBitmap, HybridBinarizer, RGBLuminanceSource, QRCodeReader } from "@zxing/library";
import { PASS_QR_OPTIONS } from "../src/lib/pass-presentation.ts";
import { canonicalPassUrl, parsePassQr } from "../src/lib/pass-url.ts";
import { admissionDateInIndia, passAdmissionSnapshotSchema } from "../src/lib/admission-days.ts";

test("personal QR decodes to the exact opaque credential with an intact quiet zone", () => {
  const token = "f6ff99e0-e610-4466-961d-91bc9d49da60";
  const text = canonicalPassUrl(token);
  const qr = QRCode.create(text, { errorCorrectionLevel: PASS_QR_OPTIONS.errorCorrectionLevel });
  assert.ok(PASS_QR_OPTIONS.margin >= 4);
  assert.equal(PASS_QR_OPTIONS.color.light, "#ffffff");
  for (const scale of [4, 8, 12]) {
    const width = (qr.modules.size + 8) * scale;
    const pixels = new Int32Array(width * width).fill(0xffffff);
    for (let y = 0; y < qr.modules.size; y++)
      for (let x = 0; x < qr.modules.size; x++)
        if (qr.modules.get(y, x))
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++)
              pixels[((y + 4) * scale + dy) * width + (x + 4) * scale + dx] = 0x08090d;
    const decoded = new QRCodeReader()
      .decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, width))))
      .getText();
    assert.equal(decoded, text);
    assert.equal(parsePassQr(decoded), token);
  }
});
test("status projection rejects invented dates/duplicates and maps the IST midnight boundary", () => {
  assert.equal(admissionDateInIndia("2026-12-17T18:29:59Z"), "2026-12-17");
  assert.equal(admissionDateInIndia("2026-12-17T18:30:00Z"), "2026-12-18");
  const day = { date: "2026-12-18", status: "upcoming", checkedInAt: null, gate: null };
  const snapshot = { serverNow: "2026-10-23T00:00:00Z", days: [day] };
  assert.equal(passAdmissionSnapshotSchema.safeParse(snapshot).success, true);
  assert.equal(
    passAdmissionSnapshotSchema.safeParse({ ...snapshot, days: [{ ...day, date: "2026-12-23" }] })
      .success,
    false,
  );
  assert.equal(
    passAdmissionSnapshotSchema.safeParse({ ...snapshot, days: [day, day] }).success,
    false,
  );
});
