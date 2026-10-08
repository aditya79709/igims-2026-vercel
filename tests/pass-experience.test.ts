import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { passCanDisplayQr, PASS_QR_OPTIONS, passWalletKey } from "../src/lib/pass-presentation.ts";
import { verifiedPassState, scanEventSelections } from "../src/lib/pass-verification.ts";
import { generateDelegateTicketPdf } from "../src/lib/ticket-pdf.ts";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";

test("staff handler denies visitors before querying and reads paid/refunded selections server-side", async () => {
  // Execute the actual handler with isolated service/session adapters, never a live customer row.
  const code = await source("src/lib/pass-staff.functions.ts");
  const compiled = transpileModule(code, {
    compilerOptions: { module: ModuleKind.CommonJS, target: ScriptTarget.ES2022 },
  }).outputText;
  let authorised = false;
  let status = "paid";
  let reads = 0;
  const headers: Headers[] = [];
  const modules: Record<string, unknown> = {
    "@tanstack/react-start": {
      createServerFn: () => ({
        validator: (schema: z.ZodType) => ({
          handler:
            (handler: (input: { data: unknown }) => Promise<unknown>) =>
            (input: { data: unknown }) =>
              handler({ data: schema.parse(input.data) }),
        }),
      }),
    },
    "@tanstack/react-start/server": { setResponseHeaders: (value: Headers) => headers.push(value) },
    zod: { z },
    "@/lib/pass-verification": { verifiedPassState, scanEventSelections },
    "@/lib/admin-session.server": {
      requireAdminSession: async () => (authorised ? { data: { authenticated: true } } : null),
    },
    "@/integrations/supabase/client.server": {
      supabaseAdmin: {
        from: (table: string) => {
          reads++;
          const query = {
            select: () => query,
            eq: () => query,
            maybeSingle: async () => ({
              error: null,
              data:
                table === "profiles"
                  ? { email: "sample@example.com", year_of_study: "2nd year", city: "Patna" }
                  : {
                      delegate_id: "CRB26-ABC123",
                      full_name: "Sample Delegate",
                      email: "old@example.com",
                      phone: null,
                      college: "Sample Institution",
                      user_id: "owner",
                      registration_type: "Events only",
                      delegate_pass_included: false,
                      selected_events: [{ name: "Purchased event", category: "Academic" }],
                      selected_pronites: [],
                      accommodation_choice: "own",
                      group_size: 1,
                      payment_status: status,
                      payment_method: "razorpay",
                      amount_due: 199,
                      fest_edition: "2026",
                      created_at: "2026-09-07",
                    },
            }),
          };
          return query;
        },
      },
    },
  };
  const exports: Record<string, (input: unknown) => Promise<Record<string, unknown>>> = {};
  new Function("require", "exports", compiled)((id: string) => {
    assert.ok(id in modules, "Unexpected import: " + id);
    return modules[id];
  }, exports);
  const request = { data: { token: "00000000-0000-4000-8000-000000000000" } };
  assert.deepEqual(await exports.getStaffDelegatePass(request), { state: "unauthorised" });
  assert.equal(reads, 0);
  authorised = true;
  const paid = await exports.getStaffDelegatePass(request);
  assert.equal(paid.validity, "active");
  const details = paid.details as Record<string, unknown>;
  assert.equal(details.fullName, "Sample Delegate");
  assert.equal(details.email, "sample@example.com");
  assert.deepEqual(details.events, [{ name: "Purchased event", category: "Academic" }]);
  assert.equal("pass_token" in details, false);
  assert.equal("user_id" in details, false);
  for (status of ["cancelled", "refunded", "failed", "pending"]) {
    assert.equal((await exports.getStaffDelegatePass(request)).validity, "invalid");
  }
  assert.ok(headers.every((header) => header.get("Cache-Control")?.includes("no-store")));
});

const source = (path: string) => readFile(new URL("../" + path, import.meta.url), "utf8");
test("QR display fails closed for pending, failed, cancelled and refunded passes", () => {
  const pass = {
    paymentStatus: "paid",
    paymentMethod: "razorpay",
    passToken: "random-token",
    delegateId: "CRB26-ABC123",
    isDemo: false,
  };
  assert.equal(passCanDisplayQr(pass), true);
  for (const status of ["pending", "failed", "cancelled", "refunded", "test_paid", "unknown"]) {
    assert.equal(passCanDisplayQr({ ...pass, paymentStatus: status }), false, status);
    assert.equal(verifiedPassState(status, "razorpay"), "invalid", status);
  }
  assert.equal(passCanDisplayQr({ ...pass, passToken: null }), false);
  assert.equal(passCanDisplayQr({ ...pass, delegateId: null }), false);
  assert.equal(passCanDisplayQr({ ...pass, isDemo: true, paymentStatus: "refunded" }), false);
  assert.equal(
    passCanDisplayQr({
      ...pass,
      isDemo: true,
      paymentStatus: "test_paid",
      paymentMethod: "not_required",
    }),
    true,
  );
  assert.equal(verifiedPassState("test_paid", "not_required"), "demo");
  assert.equal(verifiedPassState("paid", "complimentary"), "active");
  assert.equal(PASS_QR_OPTIONS.margin, 4);
  assert.equal(PASS_QR_OPTIONS.color.light, "#ffffff");
});
test("wallet targets the confirmed booking without changing its Delegate ID or QR", () => {
  assert.equal(
    passWalletKey({
      bookingIntentId: "booking-123",
      delegateId: "CRB26-ABC123",
      createdAt: "today",
    }),
    "booking-123",
  );
  assert.equal(
    passWalletKey({ bookingIntentId: null, delegateId: "CRB26-ABC123", createdAt: "today" }),
    "CRB26-ABC123",
  );
});
test("staff sees purchased snapshot events, including a retired event", () => {
  assert.deepEqual(
    scanEventSelections([
      { name: "Retired event", id: "old-event", category: "Academic" },
      "legacy-night",
      null,
      { name: 3 },
    ]),
    [
      { name: "Retired event", category: "Academic" },
      { name: "legacy-night", category: "Recorded selection" },
    ],
  );
  assert.deepEqual(scanEventSelections(null), []);
});
test("staff detail lookup authorises before any database access and is non-mutating", async () => {
  const code = await source("src/lib/pass-staff.functions.ts");
  assert.ok(code.indexOf("await requireAdminSession()") < code.indexOf('from("registrations")'));
  assert.match(code, /state: "unauthorised"/);
  assert.match(code, /z\.string\(\)\.uuid\(\)/);
  assert.match(code, /private, no-store/);
  assert.match(code, /\.eq\("pass_token", data\.token\)/);
  assert.doesNotMatch(code, /\.update\(|\.insert\(|\.delete\(|user_metadata/);
  const ui = await source("src/components/auth/StaffPassVerification.tsx");
  assert.match(ui, /60_000/);
  assert.match(ui, /visibilitychange/);
  assert.match(ui, /does not record attendance/);
});
test("celebration has a bounded redirect, reduced-motion alternative and no payment mutation", async () => {
  const [ui, css, form, profile] = await Promise.all([
    source("src/components/registration/RegistrationCelebration.tsx"),
    source("src/components/registration/registration-celebration.css"),
    source("src/components/site/RegistrationForm.tsx"),
    source("src/routes/profile.tsx"),
  ]);
  assert.match(ui, /setTimeout\(onContinue, 4800\)/);
  assert.match(ui, /clearTimeout/);
  assert.match(ui, /₹0 charged/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(ui, /supabase|submitRegistration|verifyRazorpayPayment/);
  assert.match(form, /if \(!verification.ok\) throw/);
  assert.match(form, /pass: completion.bookingIntentId/);
  assert.match(profile, /preferredKey=\{search.pass\}/);
  assert.match(profile, /import.meta.env.DEV && search.preview === "tickets"/);
});
test("PDF retains every selection and long names rather than clipping the first events", () => {
  const events = Array.from({ length: 18 }, (_, i) => ({
    name: `Complete selected event ${String(i).padStart(2, "0")}`,
    fee: 199,
  }));
  const bytes = generateDelegateTicketPdf({
    fullName: "Alexandra Beatrice Chandrasekhar Longlastname",
    delegateId: "CRB26-ABC123",
    college: "Indira Gandhi Institute of Medical Sciences",
    registrationType: "Delegate Pass + Events",
    delegatePassIncluded: true,
    selectedEvents: events,
    subtotal: 4781,
    discountAmount: 0,
    amountDue: 4781,
    paymentLabel: "Online payment verified",
    registrationDate: "7 September 2026",
    festEdition: "2026",
    demo: false,
    qrDataUrl:
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  });
  const pdf = Buffer.from(bytes).toString("latin1");
  for (const event of events) assert.ok(pdf.includes(event.name), event.name);
  for (const name of ["Alexandra", "Beatrice", "Chandrasekhar", "Longlastname"])
    assert.ok(pdf.includes(name), name);
  assert.ok(pdf.includes("CRB26-ABC123"));
  assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length, 1, "Exactly one physical PDF page");
});

test("local PDF atelier fits maximum-length Latin names and labels its bounded event summary", () => {
  const details = {
    fullName: "W".repeat(120),
    college: "W".repeat(200),
    delegateId: "CRB26-DEMO01",
    registrationType: "Delegate Pass + Events",
    delegatePassIncluded: true,
    selectedEvents: Array.from({ length: 65 }, (_, i) => ({ name: `Event ${i + 1}`, fee: 199 })),
    subtotal: 1199,
    discountAmount: 0,
    amountDue: 1199,
    paymentLabel: "Demo - no charge",
    registrationDate: "2 October 2026",
    festEdition: "2026",
    demo: true,
    designPreview: true,
    qrDataUrl:
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  };
  const bytes = generateDelegateTicketPdf(details);
  const pdf = Buffer.from(bytes).toString("latin1");
  assert.equal((pdf.match(/\/Type \/Page\b/g) ?? []).length, 1);
  assert.ok(pdf.includes("SELECTED-EVENT SUMMARY / 18 OF 65"));
  assert.ok(pdf.includes("+ 47 more. Full event details in My Pass."));
  assert.ok(pdf.includes("DESIGN DEMO - NOT VALID FOR ENTRY"));
  const intermediate = Buffer.from(
    generateDelegateTicketPdf({
      ...details,
      fullName: "William Montgomery ".repeat(6).trim(),
      college: "Indira Gandhi Institute of Medical Sciences, Patna",
    }),
  ).toString("latin1");
  const nameLines = [...intermediate.matchAll(/\d+\.\d+ (\d+\.\d+) Td\n\([^)]*William[^)]*\) Tj/g)];
  const college = intermediate.match(/\d+\.\d+ (\d+\.\d+) Td\n\(Indira Gandhi[^)]*\) Tj/);
  assert.ok(nameLines.length > 1 && college, "Long name and college remain present");
  assert.ok(
    Math.min(...nameLines.map((line) => Number(line[1]))) > Number(college[1]) + 12,
    "Name baselines retain clearance above the college, not just a line-count limit",
  );
});
