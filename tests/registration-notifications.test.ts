import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
  DELEGATE_PASS_DAYS,
  DELEGATE_REGISTRATION_FEE_INR,
  DELEGATE_REGISTRATION_TYPE,
  EVENT_PARTICIPANT_REGISTRATION_TYPE,
  registrationTypeForSelection,
} from "../src/config/delegate-registration.ts";
import {
  eventCatalogue,
  eventCategories,
  eventParticipationFee,
  PREMIUM_EVENT_FEE_INR,
  STANDARD_EVENT_FEE_INR,
} from "../src/data/eventCatalogue.ts";
import {
  isValidParticipantPhone,
  normalizeParticipantPhone,
} from "../src/lib/participant-phone.ts";
import { evaluateDemoCoupon } from "../src/lib/demo-registration.server.ts";
import {
  hashManagedCouponCode,
  managedCouponCodeHint,
  normalizeManagedCouponCode,
} from "../src/lib/coupons.server.ts";
import {
  ADMIN_REGISTRATION_SUBJECT,
  DELEGATE_CONFIRMATION_SUBJECT,
  DEMO_ENTRY_INSTRUCTION,
  DEMO_REGISTRATION_SUBJECT,
  QR_ENTRY_INSTRUCTION,
  renderAdminRegistrationEmail,
  renderDelegateConfirmationEmail,
  retryDelayMilliseconds,
  securePassUrl,
} from "../src/lib/registration-email.ts";
import { generateDelegateTicketPdf, ticketPdfFilename } from "../src/lib/ticket-pdf.ts";

const token = "4f74f45e-6e5f-4a2d-9d4f-b11737c6ce52";
const root = process.cwd();
const selectedEvents = [
  { id: "clinical-quiz", name: "Clinical Quiz", category: "Academic", fee: 199 },
];

async function source(path: string) {
  return readFile(new URL(path, `file://${root}/`), "utf8");
}

test("the published Delegate Pass is one ₹1,199 product covering all three days", () => {
  assert.equal(DELEGATE_REGISTRATION_FEE_INR, 1199);
  assert.equal(DELEGATE_REGISTRATION_TYPE, "Three-Day Delegate Pass");
  assert.deepEqual(
    DELEGATE_PASS_DAYS.map(({ day, label }) => [day, label]),
    [
      ["Day 1", "Opening Night"],
      ["Day 2", "Star Night"],
      ["Day 3", "Pro Night"],
    ],
  );
});

test("registration product labels are derived from the selected pass and events", () => {
  assert.equal(registrationTypeForSelection(true, 0), DELEGATE_REGISTRATION_TYPE);
  assert.equal(registrationTypeForSelection(false, 1), EVENT_PARTICIPANT_REGISTRATION_TYPE);
  assert.equal(registrationTypeForSelection(true, 1), DELEGATE_AND_EVENTS_REGISTRATION_TYPE);
});

test("every listed event has only the ₹199 or ₹299 participation tier", () => {
  const fees = new Set(eventCatalogue.map(eventParticipationFee));
  assert.deepEqual(fees, new Set([STANDARD_EVENT_FEE_INR, PREMIUM_EVENT_FEE_INR]));
  assert.equal(
    eventParticipationFee(eventCatalogue.find((event) => event.id === "clinical-quiz")!),
    STANDARD_EVENT_FEE_INR,
  );
  assert.equal(
    eventParticipationFee(eventCatalogue.find((event) => event.id === "athletics")!),
    PREMIUM_EVENT_FEE_INR,
  );
});

test("the complete event catalogue is canonical, unique and snapshot-ready", () => {
  const ids = eventCatalogue.map((event) => event.id);
  assert.equal(eventCatalogue.length, 65);
  assert.equal(new Set(ids).size, eventCatalogue.length, "catalogue IDs must be unique");

  for (const event of eventCatalogue) {
    assert.match(event.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(event.name.trim(), `${event.id} must have a display name`);
    assert.ok(
      eventCategories.includes(event.category as (typeof eventCategories)[number]),
      `${event.id} has an unknown category`,
    );
    assert.ok(
      [STANDARD_EVENT_FEE_INR, PREMIUM_EVENT_FEE_INR].includes(
        eventParticipationFee(event) as 199 | 299,
      ),
      `${event.id} has a non-canonical fee`,
    );
  }
});

test("registration snapshots are built from the server catalogue rather than client fields", async () => {
  const snapshotSource = await source("src/lib/registration-event-snapshots.ts");
  assert.match(
    snapshotSource,
    /new Map\(eventCatalogue\.map\(\(event\) => \[event\.id, event\]\)\)/,
  );
  assert.match(snapshotSource, /fee: eventParticipationFee\(event\)/);
  assert.match(snapshotSource, /catalogueById\.get\(id\)/);
  assert.doesNotMatch(snapshotSource, /client|submitted(?:Fee|Price)|data\.(?:fee|price|total)/i);
});

test("participant phone numbers are validated and normalized server-side", () => {
  assert.equal(isValidParticipantPhone("98765 43210"), true);
  assert.equal(isValidParticipantPhone("123"), false);
  assert.equal(normalizeParticipantPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeParticipantPhone("+91 98765 43210"), "+919876543210");
  assert.throws(() => normalizeParticipantPhone("not-a-number"));
});

test("checkout validates products and calculates the full subtotal on the server", async () => {
  const paymentSource = await source("src/lib/payment.functions.ts");
  assert.match(paymentSource, /selectedEventIds:\s*z/);
  assert.match(paymentSource, /delegatePassIncluded:\s*z\.boolean\(\)/);
  assert.match(paymentSource, /new Set\(eventIds\)\.size !== eventIds\.length/);
  assert.match(paymentSource, /Each event can be selected only once\./);
  assert.match(paymentSource, /eventSnapshotsForIds\(selectedEventIds\)/);
  assert.match(paymentSource, /selectedEvents\.length !== selectedEventIds\.length/);
  assert.match(paymentSource, /!delegatePassIncluded && selectedEvents\.length === 0/);
  assert.match(
    paymentSource,
    /delegateFee = delegatePassIncluded \? configuredDelegateFee\(\) : 0/,
  );
  assert.match(paymentSource, /selectedEvents\.reduce\([\s\S]*delegateFee\)/);
  assert.match(
    paymentSource,
    /registrationTypeForSelection\(delegatePassIncluded, selectedEvents\.length\)/,
  );
  assert.match(paymentSource, /phone:\s*(?:normalizedPhone|selection\.phone)/);
  assert.match(paymentSource, /delegate_pass_included:\s*selection\.delegatePassIncluded/);
  assert.match(paymentSource, /registration_type:\s*selection\.registrationType/);
  assert.match(paymentSource, /amount_due:\s*selection\.subtotal/);
  assert.match(paymentSource, /selected_events:\s*selectedEventsJson\(selection\.selectedEvents\)/);
  assert.match(paymentSource, /row\.amount_due \* 100/);
  assert.doesNotMatch(paymentSource, /data\.(amount|price|total)/);
});

test("product changes clear unlinked attempts but cannot rewrite an already-linked provider price", async () => {
  const paymentSource = await source("src/lib/payment.functions.ts");
  assert.match(paymentSource, /selectedEventsChanged\(/);
  assert.match(paymentSource, /registrationProductChanged\(/);
  assert.match(paymentSource, /stored\.delegate_pass_included !== selection\.delegatePassIncluded/);
  assert.match(paymentSource, /productSelectionChanged\s*=\s*registrationProductChanged\(/);
  assert.match(paymentSource, /existing\.razorpay_order_id && productSelectionChanged/);
  assert.match(paymentSource, /payment price is already locked/i);
  assert.match(paymentSource, /pricingChanged\s*=[\s\S]{0,160}productSelectionChanged/);
  assert.match(paymentSource, /razorpay_order_id:\s*pricingChanged \? null/);
  assert.match(paymentSource, /payment_attempt_id:\s*pricingChanged \? null/);
});

test("review consent includes a separately persisted refund-policy acceptance", async () => {
  const [paymentSource, migration] = await Promise.all([
    source("src/lib/payment.functions.ts"),
    source("supabase/migrations/20260803030000_event_builder_demo_registration.sql"),
  ]);
  assert.match(paymentSource, /acceptedRefund:\s*z\.literal\(true\)/);
  assert.match(paymentSource, /refund_policy_accepted_at:\s*now/);
  assert.match(migration, /add column if not exists refund_policy_accepted_at timestamptz/i);
});

test("the QR payload is random-reference-only and matches the Profile pass URL", () => {
  const url = securePassUrl("https://www.cognitoresources.in.net", token);
  assert.equal(url, `https://www.cognitoresources.in.net/pass/${token}`);
  assert.doesNotMatch(url, /delegate@example\.com|Aditya|CRB26/i);
  assert.throws(() => securePassUrl("https://www.cognitoresources.in.net", "CRB26-ABC123"));
});

test("a confirmed delegate email contains all required pass and payment details", () => {
  const passUrl = securePassUrl("https://www.cognitoresources.in.net", token);
  const email = renderDelegateConfirmationEmail({
    fullName: "A Delegate",
    delegateId: "CRB26-ABC123",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    amount: 1398,
    subtotal: 1398,
    discountAmount: 0,
    selectedEvents,
    demo: false,
    complimentary: false,
    paymentReference: "pay_verified_123",
    registrationDate: "3 August 2026 at 10:00 am",
    qrCid: "delegate-qr",
    passUrl,
    profileUrl: "https://www.cognitoresources.in.net/profile",
    supportEmail: "support@example.org",
  });

  assert.equal(email.subject, DELEGATE_CONFIRMATION_SUBJECT);
  for (const expected of [
    "A Delegate",
    "CRB26-ABC123",
    "pay_verified_123",
    "December 18–20, 2026",
    "IGIMS",
    "Clinical Quiz",
    "₹199",
    "₹1,398",
    "3 August 2026 at 10:00 am",
    QR_ENTRY_INSTRUCTION,
    "YOUR CLEAN TICKET PDF IS ATTACHED",
    "Open Profile to View, Download or Share",
    "valid college ID or government-issued identity card",
    "support@example.org",
  ]) {
    assert.ok(email.html.includes(expected) || email.text.includes(expected), expected);
  }
  assert.match(email.html, /cid:delegate-qr/);
  assert.ok(email.text.includes(passUrl));
});

test("the shared ticket generator creates a stable print-ready PDF with a secure QR", () => {
  const qrDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const pdf = generateDelegateTicketPdf({
    fullName: "A Delegate",
    delegateId: "CRB26-ABC123",
    college: "Indira Gandhi Institute of Medical Sciences",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    selectedEvents,
    subtotal: 1398,
    discountAmount: 0,
    amountDue: 1398,
    paymentLabel: "Online payment verified",
    registrationDate: "3 August 2026",
    festEdition: "2026",
    qrDataUrl,
    demo: false,
  });

  assert.equal(Buffer.from(pdf.subarray(0, 4)).toString("ascii"), "%PDF");
  assert.ok(pdf.byteLength > 4_000);
  assert.equal(ticketPdfFilename("CRB26-ABC123"), "CEREBREXIA-2026-CRB26-ABC123-Ticket.pdf");
});

test("an events-only confirmation keeps the personal Delegate ID without pass benefits", () => {
  const email = renderDelegateConfirmationEmail({
    fullName: "Event Participant",
    delegateId: "CRB26-EVENT1",
    registrationType: EVENT_PARTICIPANT_REGISTRATION_TYPE,
    delegatePassIncluded: false,
    amount: 199,
    subtotal: 199,
    discountAmount: 0,
    selectedEvents,
    demo: false,
    complimentary: false,
    paymentReference: "pay_verified_event",
    registrationDate: "3 August 2026 at 10:00 am",
    qrCid: "event-qr",
    passUrl: securePassUrl("https://www.cognitoresources.in.net", token),
    profileUrl: "https://www.cognitoresources.in.net/profile",
    supportEmail: "support@example.org",
  });

  assert.match(email.text, /Delegate ID: CRB26-EVENT1/);
  assert.match(email.text, /Registration product: Event Participant Pass/);
  assert.doesNotMatch(email.text, /Three-Day Delegate Pass includes:/);
  assert.match(email.text, /Clinical Quiz/);
});

test("the admin email is structured and contains the secure registration link", () => {
  const email = renderAdminRegistrationEmail({
    fullName: "A Delegate",
    verifiedEmail: "delegate@example.org",
    phone: "+91 98765 43210",
    college: "IGIMS",
    yearOfStudy: "Third Year",
    city: "Patna",
    delegateId: "CRB26-ABC123",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    amount: 1398,
    subtotal: 1398,
    discountAmount: 0,
    selectedEvents,
    demo: false,
    complimentary: false,
    paymentReference: "pay_verified_123",
    registrationDate: "3 August 2026 at 10:00 am",
    status: "Confirmed",
    adminUrl: "https://www.cognitoresources.in.net/cerebrexia-ops?registration=CRB26-ABC123",
    supportEmail: "support@example.org",
  });
  assert.equal(email.subject, ADMIN_REGISTRATION_SUBJECT);
  for (const expected of [
    "delegate@example.org",
    "+91 98765 43210",
    "Third Year",
    "Patna",
    "pay_verified_123",
    "CRB26-ABC123",
    "Clinical Quiz",
    "₹199",
    "₹1,398",
    "3 August 2026 at 10:00 am",
    "cerebrexia-ops?registration=CRB26-ABC123",
  ]) {
    assert.ok(email.html.includes(expected) || email.text.includes(expected), expected);
  }
});

test("a complimentary coupon email confirms a real pass without claiming payment", () => {
  const passUrl = securePassUrl("https://www.cognitoresources.in.net", token);
  const email = renderDelegateConfirmationEmail({
    fullName: "Complimentary Delegate",
    delegateId: "CRB26-FREE01",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    amount: 0,
    subtotal: 1498,
    discountAmount: 1498,
    selectedEvents,
    demo: false,
    complimentary: true,
    paymentReference: "Complimentary coupon (CER…00)",
    registrationDate: "3 August 2026 at 10:00 am",
    qrCid: "complimentary-qr",
    passUrl,
    profileUrl: "https://www.cognitoresources.in.net/profile",
    supportEmail: "support@example.org",
  });

  assert.equal(email.subject, DELEGATE_CONFIRMATION_SUBJECT);
  assert.match(email.html, /complimentary registration has been confirmed securely/i);
  assert.match(email.text, /complimentary registration was confirmed securely/i);
  assert.doesNotMatch(email.html, /payment has been verified successfully/i);
  assert.doesNotMatch(email.text, /payment was verified successfully/i);
  assert.match(email.html, /YOUR UNIQUE ENTRY QR/);
  assert.doesNotMatch(email.html, /DEMO PASS/);
});

test("demo emails are unmistakably non-admission tests and include event pricing", () => {
  const email = renderDelegateConfirmationEmail({
    fullName: "Demo Delegate",
    delegateId: "CRB26-DEMO01",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    amount: 0,
    subtotal: 1398,
    discountAmount: 1398,
    selectedEvents,
    demo: true,
    complimentary: false,
    paymentReference: "Organiser-authorised demo coupon",
    registrationDate: "3 August 2026 at 10:00 am",
    qrCid: "demo-qr",
    passUrl: securePassUrl("https://www.cognitoresources.in.net", token),
    profileUrl: "https://www.cognitoresources.in.net/profile",
    supportEmail: "support@example.org",
  });
  assert.equal(email.subject, DEMO_REGISTRATION_SUBJECT);
  assert.match(email.html, /DEMO PASS — NOT VALID FOR ENTRY/);
  assert.ok(email.text.includes(DEMO_ENTRY_INSTRUCTION));
  assert.match(email.text, /Clinical Quiz/);
  assert.match(email.text, /₹1,398/);
  assert.match(email.text, /₹0/);
});

test("demo admin notifications carry the warning, selected events and zero-total breakdown", () => {
  const email = renderAdminRegistrationEmail({
    fullName: "Demo Delegate",
    verifiedEmail: "organiser@example.org",
    phone: "+91 98765 43210",
    college: "IGIMS",
    yearOfStudy: "Third Year",
    city: "Patna",
    delegateId: "CRB26-DEMO01",
    registrationType: DELEGATE_AND_EVENTS_REGISTRATION_TYPE,
    delegatePassIncluded: true,
    amount: 0,
    subtotal: 1398,
    discountAmount: 1398,
    selectedEvents,
    demo: true,
    complimentary: false,
    paymentReference: "Organiser-authorised demo coupon",
    registrationDate: "3 August 2026 at 10:00 am",
    status: "Demo confirmed — not valid for entry",
    adminUrl: "https://www.cognitoresources.in.net/cerebrexia-ops?registration=CRB26-DEMO01",
    supportEmail: "support@example.org",
  });

  assert.equal(email.subject, DEMO_REGISTRATION_SUBJECT);
  for (const expected of [
    "DEMO PASS — NOT VALID FOR ENTRY",
    "+91 98765 43210",
    "Clinical Quiz",
    "₹199",
    "₹1,398",
    "₹0",
    "Demo confirmed — not valid for entry",
  ]) {
    assert.ok(email.html.includes(expected) || email.text.includes(expected), expected);
  }
});

test("temporary delivery failures use increasing retry delays", () => {
  assert.equal(retryDelayMilliseconds(1), 60_000);
  assert.equal(retryDelayMilliseconds(2), 5 * 60_000);
  assert.equal(retryDelayMilliseconds(3), 30 * 60_000);
  assert.equal(retryDelayMilliseconds(5), 8 * 60 * 60_000);
});

test("the demo coupon is server-only, environment-controlled and never revealed by the form", async () => {
  const [demoSource, formSource] = await Promise.all([
    source("src/lib/demo-registration.server.ts"),
    source("src/components/site/RegistrationForm.tsx"),
  ]);

  for (const variable of ["DEMO_COUPON_ENABLED", "DEMO_ZERO_COUPON_CODE", "DEMO_TEST_EMAILS"]) {
    assert.match(demoSource, new RegExp(`process\\.env\\.${variable}`));
  }
  assert.match(demoSource, /allowedEmails\.has\(normalizedEmail\)/);
  assert.match(demoSource, /timingSafeEqual/);
  assert.doesNotMatch(demoSource, /CEREBDEMO0/i);
  assert.doesNotMatch(formSource, /CEREBDEMO0|DEMO_ZERO_COUPON_CODE|DEMO_TEST_EMAILS/i);
});

test("demo eligibility requires both the enabled flag and an exact allowlisted Google email", () => {
  const names = ["DEMO_COUPON_ENABLED", "DEMO_ZERO_COUPON_CODE", "DEMO_TEST_EMAILS"] as const;
  const previous = new Map(names.map((name) => [name, process.env[name]]));
  try {
    process.env.DEMO_ZERO_COUPON_CODE = "organiser-demo-secret";
    process.env.DEMO_TEST_EMAILS = "allowed@example.org,second@example.org";
    process.env.DEMO_COUPON_ENABLED = "false";
    assert.equal(
      evaluateDemoCoupon("organiser-demo-secret", "allowed@example.org").eligible,
      false,
    );

    process.env.DEMO_COUPON_ENABLED = "true";
    assert.equal(evaluateDemoCoupon("wrong-code", "allowed@example.org").eligible, false);
    assert.equal(evaluateDemoCoupon("organiser-demo-secret", "other@example.org").eligible, false);
    assert.equal(
      evaluateDemoCoupon("ORGANISER-DEMO-SECRET", " Allowed@Example.org ").eligible,
      true,
    );
  } finally {
    for (const name of names) {
      const value = previous.get(name);
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("managed coupon codes are normalized and stored only as keyed HMACs", async () => {
  const previousSecret = process.env.COUPON_HASH_SECRET;
  try {
    process.env.COUPON_HASH_SECRET = "coupon-test-secret-that-is-longer-than-32-characters";
    const first = hashManagedCouponCode(" summer-2026 ");
    const repeated = hashManagedCouponCode("SUMMER-2026");
    const other = hashManagedCouponCode("SUMMER-2027");

    assert.equal(normalizeManagedCouponCode(" summer-2026 "), "SUMMER-2026");
    assert.equal(first.normalizedCode, "SUMMER-2026");
    assert.match(first.codeHash, /^[a-f0-9]{64}$/);
    assert.equal(first.codeHash, repeated.codeHash);
    assert.notEqual(first.codeHash, other.codeHash);
    assert.doesNotMatch(first.codeHash, /SUMMER|2026/i);
    assert.equal(first.codeHint, managedCouponCodeHint("SUMMER-2026"));
    assert.notEqual(first.codeHint, first.normalizedCode);
    assert.throws(() => normalizeManagedCouponCode("not valid code!"));
  } finally {
    if (previousSecret === undefined) delete process.env.COUPON_HASH_SECRET;
    else process.env.COUPON_HASH_SECRET = previousSecret;
  }

  const [couponServer, migration, adminSource] = await Promise.all([
    source("src/lib/coupons.server.ts"),
    source("supabase/migrations/20260803040000_production_coupon_management.sql"),
    source("src/lib/admin.functions.ts"),
  ]);
  assert.match(couponServer, /process\.env\.COUPON_HASH_SECRET/);
  assert.match(couponServer, /createHmac\("sha256", configuration\.hashSecret\)/);
  const couponTable = migration.slice(
    migration.indexOf("create table if not exists public.coupons"),
    migration.indexOf("create table if not exists public.coupon_redemptions"),
  );
  assert.match(couponTable, /code_hash text not null unique/);
  assert.match(couponTable, /code_hint text not null/);
  assert.doesNotMatch(couponTable, /\n\s*(?:code|coupon_code)\s+text/i);
  assert.match(adminSource, /SAFE_COUPON_COLUMNS/);
  assert.doesNotMatch(
    adminSource.match(/const SAFE_COUPON_COLUMNS\s*=([\s\S]*?) as const/)?.[1] ?? "",
    /code_hash/,
  );
});

test("coupon tables and RPCs are service-role-only behind forced RLS", async () => {
  const migration = await source(
    "supabase/migrations/20260803040000_production_coupon_management.sql",
  );
  for (const table of ["coupons", "coupon_redemptions"]) {
    assert.match(
      migration,
      new RegExp(`alter table public\\.${table} enable row level security`, "i"),
    );
    assert.match(
      migration,
      new RegExp(`alter table public\\.${table} force row level security`, "i"),
    );
    assert.match(
      migration,
      new RegExp(
        `revoke all privileges on table public\\.${table}\\s+from public, anon, authenticated`,
        "i",
      ),
    );
    assert.match(
      migration,
      new RegExp(`grant all privileges on table public\\.${table} to service_role`, "i"),
    );
  }
  for (const signature of [
    "preview_registration_coupon\\(text, uuid, integer\\)",
    "reserve_registration_coupon\\(uuid, uuid, text, integer\\)",
    "clear_registration_coupon_reservation\\(uuid, uuid, integer\\)",
    "admin_delete_or_archive_coupon\\(uuid\\)",
  ]) {
    assert.match(
      migration,
      new RegExp(
        `revoke all on function public\\.${signature}\\s+from public, anon, authenticated`,
        "i",
      ),
    );
    assert.match(
      migration,
      new RegExp(`grant execute on function public\\.${signature}\\s+to service_role`, "i"),
    );
  }
  assert.doesNotMatch(migration, /create policy[\s\S]{0,180}(?:coupons|coupon_redemptions)/i);
});

test("managed discounts are bounded and 100% coupons use a short-lived complimentary path", async () => {
  const [migration, complimentaryMigration, adminSource, couponServer, paymentSource] =
    await Promise.all([
      source("supabase/migrations/20260803040000_production_coupon_management.sql"),
      source("supabase/migrations/20260803050000_complimentary_managed_coupons.sql"),
      source("src/lib/admin.functions.ts"),
      source("src/lib/coupons.server.ts"),
      source("src/lib/payment.functions.ts"),
    ]);
  assert.match(migration, /discount_type = 'fixed' and discount_value between 1 and 1000000/);
  assert.match(migration, /discount_type = 'percent' and discount_value between 1 and 99/);
  assert.match(
    complimentaryMigration,
    /discount_type = 'percent' and discount_value between 1 and 100/,
  );
  assert.match(complimentaryMigration, /p_discount_value < 1 or p_discount_value > 100/);
  assert.match(
    complimentaryMigration,
    /floor\(\(p_subtotal::numeric \* p_discount_value::numeric\) \/ 100\)/,
  );
  assert.match(complimentaryMigration, /calculated := least\(p_discount_value, p_subtotal - 1\)/);
  assert.match(complimentaryMigration, /if p_discount_value < 100 then/);
  assert.match(complimentaryMigration, /calculated := least\(calculated, p_subtotal - 1\)/);
  assert.match(complimentaryMigration, /final_amount >= 0/);
  assert.match(complimentaryMigration, /subtotal_amount = discount_amount \+ final_amount/);
  assert.match(complimentaryMigration, /new\.ends_at is null/);
  assert.match(complimentaryMigration, /effective_start \+ interval '31 days'/);
  assert.match(complimentaryMigration, /new\.maximum_discount is not null/);
  assert.match(adminSource, /value\.discountType === "percent" && value\.discountValue > 100/);
  assert.match(adminSource, /A 100 percent complimentary coupon must expire within 31 days/);
  assert.match(adminSource, /value\.discountType === "fixed" && value\.maximumDiscount !== null/);
  assert.match(couponServer, /row\.amount_due < 0/);

  const confirmStart = complimentaryMigration.indexOf(
    "create or replace function public.confirm_complimentary_registration",
  );
  const confirmEnd = complimentaryMigration.indexOf(
    "revoke all on function public.confirm_complimentary_registration",
    confirmStart,
  );
  const confirmation = complimentaryMigration.slice(confirmStart, confirmEnd);
  assert.ok(confirmStart >= 0 && confirmEnd > confirmStart);
  assert.match(confirmation, /pg_advisory_xact_lock/);
  assert.match(confirmation, /from public\.registrations[\s\S]*for update/);
  assert.match(confirmation, /from public\.coupons[\s\S]*for update/);
  assert.match(confirmation, /discount_value <> 100/);
  assert.match(confirmation, /redemption_record\.final_amount <> 0/);
  assert.match(confirmation, /payment_method = 'not_required'/);
  assert.match(confirmation, /payment_status = 'paid'/);
  assert.match(
    complimentaryMigration,
    /revoke all on function public\.confirm_complimentary_registration\(uuid, uuid\)[\s\S]*to service_role/,
  );

  const complimentaryBranch = paymentSource.slice(
    paymentSource.indexOf("if (reservedQuote.amountDue === 0)"),
    paymentSource.indexOf("return {", paymentSource.indexOf("if (reservedQuote.amountDue === 0)")) +
      300,
  );
  assert.match(complimentaryBranch, /confirmManagedComplimentaryCoupon/);
  assert.match(complimentaryBranch, /payment_status !== "paid"/);
  assert.match(complimentaryBranch, /payment_method !== "not_required"/);
});

test("coupon schedules, total capacity and per-account limits are enforced at preview and reserve", async () => {
  const migration = await source(
    "supabase/migrations/20260803040000_production_coupon_management.sql",
  );
  assert.match(migration, /usage_limit is null or usage_limit between 1 and 1000000/);
  assert.match(migration, /per_user_limit between 1 and 100/);
  assert.match(migration, /ends_at > starts_at/);

  for (const functionName of ["preview_registration_coupon", "reserve_registration_coupon"]) {
    const start = migration.indexOf(`create or replace function public.${functionName}`);
    const end = migration.indexOf("create or replace function public.", start + 30);
    const body = migration.slice(start, end < 0 ? migration.length : end);
    assert.match(body, /not coupon_record\.is_active/);
    assert.match(body, /coupon_record\.archived_at is not null/);
    assert.match(body, /coupon_record\.starts_at[^\n]*> now\(\)/);
    assert.match(body, /coupon_record\.ends_at[^\n]*<= now\(\)/);
    assert.match(body, /p_subtotal < coupon_record\.minimum_subtotal/);
    assert.match(
      body,
      functionName === "preview_registration_coupon"
        ? /capacity_count - existing_count >= coupon_record\.usage_limit/
        : /capacity_count >= coupon_record\.usage_limit/,
    );
    assert.match(
      body,
      functionName === "preview_registration_coupon"
        ? /user_count - existing_count >= coupon_record\.per_user_limit/
        : /user_count >= coupon_record\.per_user_limit/,
    );
    assert.match(body, /status in \('reserved', 'committed', 'redeemed', 'refunded'\)/);
  }
});

test("database guards make coupon limit reductions and active schedules race-safe", async () => {
  const migration = await source(
    "supabase/migrations/20260803040000_production_coupon_management.sql",
  );
  const guardStart = migration.indexOf(
    "create or replace function public.guard_coupon_admin_write",
  );
  const guardEnd = migration.indexOf(
    "create or replace function public.calculate_coupon_discount",
    guardStart,
  );
  const guard = migration.slice(guardStart, guardEnd);

  assert.ok(guardStart >= 0 && guardEnd > guardStart, "coupon write guard must exist");
  assert.match(guard, /new\.is_active[\s\S]*?new\.ends_at <= now\(\)/);
  assert.match(guard, /coupon_active_schedule_expired/);
  assert.match(guard, /cr\.status in \('reserved', 'committed', 'redeemed', 'refunded'\)/);
  assert.match(guard, /new\.usage_limit < accounted_count/);
  assert.match(guard, /coupon_usage_limit_below_accounted_use/);
  assert.match(guard, /group by cr\.user_id/);
  assert.match(guard, /new\.per_user_limit < maximum_user_count/);
  assert.match(guard, /coupon_per_user_limit_below_accounted_use/);
  assert.match(guard, /old\.archived_at is not null/);
  assert.match(guard, /coupon_archived_immutable/);
  assert.match(guard, /new\.code_hash is distinct from old\.code_hash/);
  assert.match(guard, /coupon_code_locked_by_active_checkout/);
  assert.match(guard, /revoke all on function public\.guard_coupon_admin_write\(\)/);
  assert.match(guard, /create trigger coupons_guard_admin_write/);
  assert.match(guard, /before insert or update on public\.coupons/);
});

test("managed coupon preview is read-only while final reservation is atomic and idempotent", async () => {
  const [migration, reservationRepair] = await Promise.all([
    source("supabase/migrations/20260803040000_production_coupon_management.sql"),
    source("supabase/migrations/20260803080000_fix_coupon_reservation_conflict.sql"),
  ]);
  const previewStart = migration.indexOf(
    "create or replace function public.preview_registration_coupon",
  );
  const previewEnd = migration.indexOf(
    "revoke all on function public.preview_registration_coupon",
    previewStart,
  );
  const preview = migration.slice(previewStart, previewEnd);
  const reserveStart = migration.indexOf(
    "create or replace function public.reserve_registration_coupon",
  );
  const reserveEnd = migration.indexOf(
    "revoke all on function public.reserve_registration_coupon",
    reserveStart,
  );
  const reserve = migration.slice(reserveStart, reserveEnd);

  assert.ok(previewStart >= 0 && previewEnd > previewStart, "preview RPC must be defined");
  assert.doesNotMatch(preview, /\b(?:insert|update|delete)\b/i);
  assert.doesNotMatch(preview, /\bfor update\b|pg_advisory_xact_lock/i);
  assert.match(preview, /return query select/);
  assert.match(preview, /r\.razorpay_order_id is not null/);
  assert.match(preview, /existing_redemption\.subtotal_amount <> p_subtotal/);
  assert.match(preview, /existing_redemption\.final_amount/);
  assert.match(
    preview,
    /existing_count := case when existing_redemption\.id is null then 0 else 1/,
  );

  assert.ok(reserveStart >= 0 && reserveEnd > reserveStart, "reservation RPC must be defined");
  assert.match(reserve, /pg_advisory_xact_lock/);
  assert.match(reserve, /from public\.registrations[\s\S]*?for update/);
  assert.match(reserve, /from public\.coupons[\s\S]*?for update/);
  assert.match(reserve, /already_counted :=/);
  assert.match(
    reserve,
    /on conflict on constraint coupon_redemptions_coupon_registration_unique do update/,
  );
  assert.match(reservationRepair, /pg_get_functiondef/);
  assert.match(
    reservationRepair,
    /on conflict on constraint coupon_redemptions_coupon_registration_unique do update/,
  );
  assert.match(
    reserve,
    /razorpay_order_id = case[\s\S]*?status in \('committed', 'redeemed'\)[\s\S]*?else null/,
  );
  assert.match(
    reserve,
    /razorpay_payment_id = case[\s\S]*?status in \('committed', 'redeemed'\)[\s\S]*?else null/,
  );
  assert.match(reserve, /coupon_pricing_locked/);
  assert.match(reserve, /update public\.registrations[\s\S]*?coupon_id = coupon_record\.id/);
  assert.match(migration, /unique \(coupon_id, registration_id\)/);
  assert.match(
    migration,
    /create unique index if not exists coupon_redemptions_active_registration_unique/,
  );
});

test("coupon accounting follows order, payment, refund and safe-deletion lifecycle transitions", async () => {
  const migration = await source(
    "supabase/migrations/20260803040000_production_coupon_management.sql",
  );
  const syncStart = migration.indexOf(
    "create or replace function public.sync_coupon_redemption_with_registration",
  );
  const syncEnd = migration.indexOf(
    "create or replace function public.release_coupon_reservation_before_registration_delete",
    syncStart,
  );
  const sync = migration.slice(syncStart, syncEnd);
  const releaseStart = syncEnd;
  const releaseEnd = migration.indexOf(
    "create or replace function public.admin_delete_or_archive_coupon",
    releaseStart,
  );
  const release = migration.slice(releaseStart, releaseEnd);
  const deletionStart = releaseEnd;
  const deletionEnd = migration.indexOf("alter table public.admin_audit_log", deletionStart);
  const deletion = migration.slice(deletionStart, deletionEnd);

  assert.match(sync, /new\.razorpay_order_id is not null/);
  assert.match(sync, /status = case when status = 'reserved' then 'committed'/);
  assert.match(sync, /new\.payment_status = 'paid'/);
  assert.match(sync, /set status = 'redeemed'/);
  assert.match(
    sync,
    /new\.payment_status = 'test_paid'[\s\S]*?new\.payment_method = 'razorpay'[\s\S]*?set status = 'released'/,
  );
  assert.match(sync, /new\.payment_status = 'refunded'/);
  assert.match(sync, /set status = 'refunded'/);
  assert.match(sync, /after update of razorpay_order_id, payment_status/);

  assert.match(release, /before delete on public\.registrations/);
  assert.match(release, /status in \('reserved', 'committed'\)/);
  assert.match(release, /old\.payment_status in \('pending', 'failed'\)/);
  assert.doesNotMatch(release, /old\.payment_status in \([^)]*paid/);
  assert.match(
    migration,
    /registration_id uuid references public\.registrations\(id\) on delete set null/,
  );

  assert.match(deletion, /select exists\([\s\S]*?public\.coupon_redemptions/);
  assert.match(deletion, /if has_history then[\s\S]*?is_active = false/);
  assert.match(deletion, /archived_at = coalesce\(archived_at, now\(\)\)/);
  assert.match(deletion, /return 'archived'/);
  assert.match(deletion, /delete from public\.coupons/);
  assert.match(deletion, /return 'deleted'/);
});

test("demo codes remain isolated from managed and complimentary coupons", async () => {
  const [paymentSource, couponServer, demoSource, adminSource, migration] = await Promise.all([
    source("src/lib/payment.functions.ts"),
    source("src/lib/coupons.server.ts"),
    source("src/lib/demo-registration.server.ts"),
    source("src/lib/admin.functions.ts"),
    source("supabase/migrations/20260803040000_production_coupon_management.sql"),
  ]);
  const resolverStart = paymentSource.indexOf("async function resolveCouponForPreview");
  const resolverEnd = paymentSource.indexOf(
    "async function activateDemoRegistration",
    resolverStart,
  );
  const resolver = paymentSource.slice(resolverStart, resolverEnd);
  const activationStart = resolverEnd;
  const activationEnd = paymentSource.indexOf(
    "async function dispatchRegistrationNotificationsSafely",
    activationStart,
  );
  const activation = paymentSource.slice(activationStart, activationEnd);

  assert.ok(
    resolver.indexOf("if (demoCoupon.promoCode)") < resolver.indexOf("previewManagedCoupon"),
    "configured demo codes must never fall through to managed coupons",
  );
  assert.match(demoSource, /export function isReservedDemoCouponCode/);
  assert.match(demoSource, /constantTimeEqual\(supplied, configuredCoupon\)/);
  assert.match(adminSource, /if \(isReservedDemoCouponCode\(code\)\)/);
  assert.match(activation, /promo_code:\s*DEMO_PROMO_MARKER/);
  assert.match(activation, /coupon_id:\s*null/);
  assert.match(couponServer, /row\.amount_due < 0/);
  assert.match(migration, /Null for no coupon and the separate organiser demo flow/);
  assert.doesNotMatch(migration, /insert into public\.coupons[\s\S]*?values/i);
});

test("coupon admin APIs require an authenticated same-origin session and audit every mutation", async () => {
  const adminSource = await source("src/lib/admin.functions.ts");
  const getStart = adminSource.indexOf("export const getAdminCoupons");
  const getEnd = adminSource.indexOf("function couponDatabaseValues", getStart);
  const getHandler = adminSource.slice(getStart, getEnd);
  assert.match(getHandler, /await hasAdminSession\(\)/);
  assert.match(getHandler, /loadCouponData\(\)/);

  const mutationNames = ["createCoupon", "updateCoupon", "setCouponActive", "deleteCoupon"];
  for (const [index, name] of mutationNames.entries()) {
    const start = adminSource.indexOf(`export const ${name}`);
    const nextName = mutationNames[index + 1];
    const next = nextName ? adminSource.indexOf(`export const ${nextName}`, start) : -1;
    const fallbackEnd = adminSource.indexOf("export const publishAnnouncement", start);
    const handler = adminSource.slice(start, next >= 0 ? next : fallbackEnd);
    assert.ok(start >= 0 && handler.length > 0, `${name} must exist`);
    assert.match(handler, /isTrustedAdminRequest\(\)/, `${name} must reject cross-site writes`);
    assert.match(handler, /await hasAdminSession\(\)/, `${name} must require the admin session`);
  }

  const createStart = adminSource.indexOf("export const createCoupon");
  const updateStart = adminSource.indexOf("export const updateCoupon", createStart);
  const activateStart = adminSource.indexOf("export const setCouponActive", updateStart);
  const deleteStart = adminSource.indexOf("export const deleteCoupon", activateStart);
  const publishStart = adminSource.indexOf("export const publishAnnouncement", deleteStart);
  const createHandler = adminSource.slice(createStart, updateStart);
  const updateHandler = adminSource.slice(updateStart, activateStart);
  const activateHandler = adminSource.slice(activateStart, deleteStart);
  const deleteHandler = adminSource.slice(deleteStart, publishStart);
  assert.match(createHandler, /couponCodeFields\(data\.code\)/);
  assert.match(createHandler, /"coupon\.created", "coupon"/);
  assert.match(createHandler, /createdCode:\s*codeFields\.normalizedCode/);
  assert.match(updateHandler, /validateCouponLimits\(/);
  assert.match(updateHandler, /"coupon\.updated", "coupon"/);
  assert.match(activateHandler, /"coupon\.activated"\s*:\s*"coupon\.deactivated"/);
  assert.match(deleteHandler, /admin_delete_or_archive_coupon/);
  assert.match(deleteHandler, /"coupon\.deleted"\s*:\s*"coupon\.archived"/);
});

test("coupon admin UI exposes explicit lifecycle controls without exposing backend secrets", async () => {
  const [adminRoute, registrationForm, auditRecord] = await Promise.all([
    source("src/routes/cerebrexia-ops.tsx"),
    source("src/components/site/RegistrationForm.tsx"),
    source("src/components/admin/AuditRecord.tsx"),
  ]);
  const managerStart = adminRoute.indexOf("function CouponManager");
  const managerEnd = adminRoute.indexOf("function CouponCard", managerStart);
  const manager = adminRoute.slice(managerStart, managerEnd);
  const cardStart = managerEnd;
  const cardEnd = adminRoute.indexOf("function CouponStatusBadge", cardStart);
  const card = adminRoute.slice(cardStart, cardEnd);

  assert.match(manager, /One-time coupon code/);
  assert.match(manager, /Dismiss one-time coupon code/);
  assert.match(manager, /Save coupon changes/);
  assert.match(manager, /Create coupon/);
  assert.match(manager, /Total-use limit/);
  assert.match(manager, /Per-account limit/);
  assert.match(manager, /Starts \(optional\)/);
  assert.match(manager, /Ends \(optional\)/);
  assert.match(manager, /Delete or archive this coupon\?/);
  assert.match(manager, /permanently deleted if unused/);
  assert.match(manager, /archive and deactivate it/);
  assert.match(card, /Archived coupon retained as a read-only financial record/);
  assert.match(card, /coupon\.codeHint/);
  assert.match(card, /Deactivate/);
  assert.match(card, /Activate/);
  assert.match(card, /Delete \/ archive/);
  assert.doesNotMatch(card, /Delete record/);

  assert.doesNotMatch(adminRoute, /\.from\(["']coupons["']\)/);
  assert.doesNotMatch(registrationForm, /\.from\(["'](?:coupons|coupon_redemptions)["']\)/);
  assert.match(adminRoute, /<AuditRecord\b/);
  assert.match(auditRecord, /visibleAuditDetails\(entry\.details\)/);
  assert.match(auditRecord, /<DetailValue value=\{details\.value\}/);
  assert.match(auditRecord, /JSON\.stringify\(details\.value, null, 2\)/);
});

test("coupon Apply uses an authenticated preview-only endpoint with canonical server pricing", async () => {
  const paymentSource = await source("src/lib/payment.functions.ts");
  const resolverStart = paymentSource.indexOf("async function resolveCouponForPreview");
  const resolverEnd = paymentSource.indexOf(
    "async function activateDemoRegistration",
    resolverStart,
  );
  const resolver = paymentSource.slice(resolverStart, resolverEnd);
  const previewStart = paymentSource.indexOf("export const validateRegistrationCoupon");
  const previewEnd = paymentSource.indexOf("export const submitRegistration", previewStart);
  const previewHandler = paymentSource.slice(previewStart, previewEnd);

  assert.ok(resolverStart >= 0 && resolverEnd > resolverStart, "coupon resolver must exist");
  assert.match(resolver, /evaluateDemoCoupon\(options\.code, options\.googleEmail\)/);
  assert.match(resolver, /if \(demoCoupon\.promoCode\)/);
  assert.match(resolver, /consumeDemoCouponAttempts\(fingerprints, demoCoupon\.eligible\)/);
  assert.match(resolver, /if \(!demoCoupon\.eligible \|\| !accepted\)/);
  assert.match(resolver, /kind:\s*"demo"/);
  assert.match(resolver, /discountAmount:\s*options\.subtotal/);
  assert.match(resolver, /amountDue:\s*0/);
  const demoBranchIndex = resolver.indexOf("if (demoCoupon.promoCode)");
  const managedPreviewIndex = resolver.indexOf("previewManagedCoupon");
  assert.ok(
    managedPreviewIndex > demoBranchIndex,
    "an exact demo-code match must be handled before managed coupon lookup",
  );
  assert.match(
    resolver,
    /previewManagedCoupon\(\{[\s\S]*?code:\s*options\.code[\s\S]*?userId:\s*options\.userId[\s\S]*?subtotal:\s*options\.subtotal/,
  );
  assert.match(resolver, /kind:\s*"managed"/);
  assert.match(resolver, /throw new Error\(DEMO_COUPON_ERROR\)/);

  assert.ok(previewStart >= 0 && previewEnd > previewStart, "coupon preview endpoint must exist");
  assert.match(previewHandler, /\.middleware\(\[requireSupabaseAuth\]\)/);
  assert.match(previewHandler, /\.validator\(couponValidationSchema\)/);
  assert.match(
    previewHandler,
    /resolveRegistrationPricing\(data\.delegatePassIncluded, data\.selectedEventIds\)/,
  );
  assert.match(
    previewHandler,
    /resolveCouponForPreview\(\{[\s\S]*?code:\s*data\.couponCode[\s\S]*?googleEmail:\s*context\.googleEmail[\s\S]*?userId:\s*context\.userId[\s\S]*?subtotal:\s*pricing\.subtotal/,
  );
  assert.match(previewHandler, /discountAmount:\s*coupon\.discountAmount/);
  assert.match(previewHandler, /amountDue:\s*coupon\.amountDue/);
  assert.doesNotMatch(
    previewHandler,
    /supabaseAdmin|\.from\("registrations"\)|reserveManagedCoupon|ensureRazorpayOrder|activateDemoRegistration|dispatchDemoNotifications|createRazorpayOrder/,
  );

  const finalSubmit = paymentSource.slice(previewEnd);
  assert.match(finalSubmit, /resolveCouponForPreview\(\{/);
  assert.match(finalSubmit, /activateDemoRegistration\(/);
  assert.match(finalSubmit, /reserveManagedCoupon\(/);
});

test("the mobile number must be confirmed, then locks until Edit is selected", async () => {
  const formSource = await source("src/components/site/RegistrationForm.tsx");
  assert.match(formSource, /const \[phoneConfirmed, setPhoneConfirmed\] = useState\(false\)/);
  assert.match(formSource, /phoneValid\s*&&\s*phoneConfirmed/);
  assert.match(
    formSource,
    /setPhoneConfirmed\(Boolean\(savedPhone && isValidParticipantPhone\(savedPhone\)\)\)/,
  );
  assert.match(formSource, /readOnly=\{phoneConfirmed \|\| disabled\}/);
  assert.match(formSource, /aria-readonly=\{phoneConfirmed \|\| disabled\}/);
  assert.match(formSource, /onConfirmPhone=\{\(\) => \{[\s\S]{0,220}setPhoneConfirmed\(true\)/);
  assert.match(formSource, /onEditPhone=\{\(\) => \{[\s\S]{0,160}setPhoneConfirmed\(false\)/);
  assert.match(formSource, /<Check aria-hidden="true"[^>]*\/> Confirm/);
  assert.match(formSource, /<Pencil aria-hidden="true"[^>]*\/> Edit/);
  assert.match(formSource, /Number confirmed\. It stays private and off your QR\./);
});

test("one Google account can securely create several separately idempotent passes", async () => {
  const [formSource, paymentSource, profileSource, multiPassMigration] = await Promise.all([
    source("src/components/site/RegistrationForm.tsx"),
    source("src/lib/payment.functions.ts"),
    source("src/lib/profile.functions.ts"),
    source("supabase/migrations/20260803090000_multiple_account_passes.sql"),
  ]);

  assert.match(
    multiPassMigration,
    /drop index if exists public\.registrations_user_edition_unique/,
  );
  assert.match(
    multiPassMigration,
    /registrations_user_edition_intent_unique[\s\S]*\(user_id, fest_edition, booking_intent_id\)/,
  );
  assert.match(paymentSource, /bookingIntentId: z\.string\(\)\.uuid/);
  assert.match(paymentSource, /loadRegistrationByIntent\(context\.userId, data\.bookingIntentId\)/);
  assert.match(paymentSource, /booking_intent_id: bookingIntentId/);
  assert.match(paymentSource, /loadRegistrationById\(row\.id, context\.userId\)/);
  assert.match(profileSource, /registrations: ProfileRegistration\[\]/);
  assert.match(profileSource, /\.order\("created_at", \{ ascending: false \}\)/);
  assert.match(formSource, /!registrationComplete \? \(/);
  assert.match(formSource, /Create another separate pass from this account/);
  assert.match(formSource, /Create another pass/);
  assert.match(formSource, /window\.crypto\.randomUUID\(\)/);
});

test("coupon Apply state is race-safe and resets whenever priced inputs change", async () => {
  const formSource = await source("src/components/site/RegistrationForm.tsx");
  const applyStart = formSource.indexOf("async function applyCoupon");
  const applyEnd = formSource.indexOf("async function beginPayment", applyStart);
  const applyFunction = formSource.slice(applyStart, applyEnd);

  assert.ok(applyStart >= 0 && applyEnd > applyStart, "coupon Apply handler must exist");
  assert.match(applyFunction, /await validateRegistrationCoupon\(/);
  assert.match(
    applyFunction,
    /data:\s*\{ couponCode: code, delegatePassIncluded, selectedEventIds \}/,
  );
  assert.match(applyFunction, /couponRequestVersion\.current !== requestVersion/);
  assert.match(applyFunction, /setAuthoritativePricing\(/);
  assert.match(applyFunction, /setCouponState\("applied"\)/);
  assert.doesNotMatch(applyFunction, /submitRegistration|ensureRazorpayOrder/);

  assert.match(formSource, /\(!couponCode\.trim\(\) \|\| couponApplied\)/);
  assert.match(formSource, /function changeSelection[\s\S]{0,300}setCouponState\("idle"\)/);
  assert.match(formSource, /onPhoneChange=\{\(value\) => \{[\s\S]{0,220}invalidateCoupon\(/);
  assert.match(formSource, /onCouponChange=\{\(value\) => \{[\s\S]{0,260}setCouponState\("idle"\)/);
  assert.match(formSource, /\? "Applied"[\s\S]{0,80}: "Apply"/);
  assert.match(formSource, /Coupon applied securely\. It will be revalidated at confirmation\./);
  assert.match(formSource, /const submitBlockers = registrationComplete/);
  assert.match(formSource, /confirm your mobile number in Your details/);
  assert.match(formSource, /select Apply beside the coupon code/);
  assert.match(formSource, /complete the Cloudflare security check/);
  assert.match(formSource, /Before confirming this ₹0 registration:/);
});

test("Pronites leads with three photo-neutral expected 2026 artists before the documented 2025 lineup", async () => {
  const [routeSource, revealSource, archiveSource, archiveDataSource] = await Promise.all([
    source("src/routes/pronites.tsx"),
    source("src/components/site/ProNightLineup.tsx"),
    source("src/components/site/Archive2025Spotlight.tsx"),
    source("src/data/archive2025.ts"),
  ]);

  const revealPosition = routeSource.indexOf("<ProNightLineup />");
  const archivePosition = routeSource.indexOf("<Archive2025Spotlight />");
  assert.ok(revealPosition >= 0 && archivePosition > revealPosition);
  assert.doesNotMatch(routeSource, /<ComingSoon/);
  for (const id of ["opening-night", "star-night", "pro-night"]) {
    assert.match(revealSource, new RegExp(`id: "${id}"`));
  }
  assert.match(revealSource, /blur-\[7px\]/);
  for (const artist of ["Akhil Sachdeva", "Asees Kaur", "Darshan Raval"]) {
    assert.match(revealSource, new RegExp(`artist: "${artist}"`));
  }
  for (const date of ["18 December 2026", "19 December 2026", "20 December 2026"]) {
    assert.match(revealSource, new RegExp(`date: "${date}"`));
  }
  assert.match(revealSource, /supportingAct: "DJ Night"/);
  assert.match(revealSource, /Expected artist/);
  assert.match(revealSource, /alt=""[\s\S]{0,80}aria-hidden="true"/);
  assert.match(archiveSource, /const featuredArtist = archive2025Artists\[0\]/);
  assert.match(archiveSource, /Final-night headliner|featuredArtist\.billing/);
  assert.match(archiveSource, /md:left-1\/2/);
  assert.match(
    archiveDataSource,
    /import sonuNigamPhoto from "@\/assets\/artists\/artist-sonu-nigam\.jpg"/,
  );
  assert.match(archiveDataSource, /image: sonuNigamPhoto/);
  assert.match(archiveDataSource, /name: "Sonu Nigam"[\s\S]{0,180}Final-night headliner/);
});

test("registration welcome runs only from intentional links and always offers an exit", async () => {
  const [routeSource, batSource, launchSource] = await Promise.all([
    source("src/routes/register.tsx"),
    source("src/components/registration/RegistrationBatArrival.tsx"),
    source("src/components/motion/registration-launch.ts"),
  ]);

  assert.match(routeSource, /<RegistrationBatArrival \/>/);
  assert.match(batSource, /<dialog[\s\S]{0,200}aria-labelledby="bat-welcome-title"/);
  assert.match(batSource, /registration-bat-silhouette\.png/);
  assert.match(
    batSource,
    /onCancel=\{\(event\) => \{[\s\S]{0,100}event\.preventDefault\(\);[\s\S]{0,40}finish\(\)/,
  );
  assert.match(batSource, /onClick=\{finish\}[\s\S]{0,40}Skip intro/);
  assert.match(batSource, /setTimeout\(finish, REGISTRATION_STORM_DURATION_MS\)/);
  assert.match(batSource, /"--ink-begin": `\$\{begin\}s`/);
  assert.match(batSource, /offsetPath: `path\("\$\{path\}"\)`/);
  assert.match(batSource, /if \(reduced\.matches \|\| document\.hidden\)/);
  assert.match(batSource, /clearTimeout\(timer\)/);
  assert.match(batSource, /dialog\.close\(\)/);
  assert.match(batSource, /if \(finishedRef\.current\) return/);
  assert.match(batSource, /registrationWriting\.map/);
  assert.match(
    batSource,
    /id="bat-welcome-ink"\s+gradientUnits="userSpaceOnUse"/,
    "Horizontal pen strokes need a shared gradient coordinate system",
  );
  assert.doesNotMatch(batSource, /<text\b|bat-welcome-glyph/);
  assert.match(batSource, /fest\.dateDisplay/);
  assert.match(batSource, /import\.meta\.env\.DEV && new URLSearchParams/);
  assert.match(batSource, /prefers-reduced-motion: reduce/);
  assert.match(batSource, /Welcome to the world of CEREBREXIA\./);
  assert.doesNotMatch(batSource, /bat-welcome-avatar|cerebrexia-avatar-royal/);
  assert.match(launchSource, /cerebrexia-registration-launch-origin/);
  assert.match(launchSource, /closest<HTMLAnchorElement>\("a\[href\]"\)/);
  assert.match(launchSource, /url\.origin !== window\.location\.origin/);
  assert.match(launchSource, /sessionStorage\.removeItem\(STORAGE_KEY\)/);
  assert.match(launchSource, /age < 12_000/);
});

test("events-only checkout receives one Delegate Pass reminder and can continue once", async () => {
  const formSource = await source("src/components/site/RegistrationForm.tsx");
  const requestStart = formSource.indexOf("function requestFinalConfirmation");
  const requestEnd = formSource.indexOf(
    "function handleDelegatePassReminderOpenChange",
    requestStart,
  );
  const requestHandler = formSource.slice(requestStart, requestEnd);
  const continueStart = formSource.indexOf("function continueWithoutDelegatePass");
  const continueEnd = formSource.indexOf("function closeCompletion", continueStart);
  const continueHandler = formSource.slice(continueStart, continueEnd);
  const addStart = formSource.indexOf("function addDelegatePassFromReminder");
  const addEnd = formSource.indexOf("function continueWithoutDelegatePass", addStart);
  const addHandler = formSource.slice(addStart, addEnd);

  assert.match(formSource, /const delegatePassReminderAcknowledgedRef = useRef\(false\)/);
  assert.match(
    requestHandler,
    /!delegatePassIncluded && !delegatePassReminderAcknowledgedRef\.current/,
  );
  assert.match(requestHandler, /setDelegatePassReminderOpen\(true\)/);
  assert.match(requestHandler, /void beginPayment\(\)/);
  assert.match(continueHandler, /delegatePassReminderAcknowledgedRef\.current = true/);
  assert.match(continueHandler, /void beginPayment\(\)/);
  assert.match(addHandler, /changeDelegatePass\(\)/);
  assert.match(addHandler, /apply your coupon again/);
  assert.match(formSource, /onSubmit=\{requestFinalConfirmation\}/);
  assert.match(formSource, /Continue with events only/);
  assert.match(formSource, /this reminder will not interrupt you again/i);
});

test("a verified ₹0 coupon opens a truthful completion dialog without Razorpay", async () => {
  const [formSource, paymentSource] = await Promise.all([
    source("src/components/site/RegistrationForm.tsx"),
    source("src/lib/payment.functions.ts"),
  ]);
  const completionDialog = await source("src/components/registration/RegistrationCelebration.tsx");
  const complimentaryStart = paymentSource.indexOf("if (reservedQuote.amountDue === 0)");
  const razorpayStart = paymentSource.indexOf("ensureRazorpayOrder", complimentaryStart);
  const complimentaryBranch = paymentSource.slice(complimentaryStart, razorpayStart);

  assert.match(formSource, /const complimentary = responsePricing\?\.amountDue === 0/);
  assert.match(formSource, /kind: complimentary \? "complimentary" : "payment"/);
  assert.match(formSource, /Complimentary registration confirmed — ₹0 due/);
  assert.match(completionDialog, /₹0 charged/i);
  assert.match(formSource, /completion=\{completion\} onContinue=\{onClose\}/);
  assert.doesNotMatch(completionDialog, /complimentary[\s\S]{0,180}payment successful/i);
  assert.match(complimentaryBranch, /confirmManagedComplimentaryCoupon/);
  assert.match(complimentaryBranch, /return\s*\{/);
  assert.doesNotMatch(complimentaryBranch, /ensureRazorpayOrder|createRazorpayOrder/);
});

test("an authorised demo returns before Razorpay order creation", async () => {
  const paymentSource = await source("src/lib/payment.functions.ts");
  const submitStart = paymentSource.indexOf("export const submitRegistration");
  const submitEnd = paymentSource.indexOf("export const verifyRazorpayPayment", submitStart);
  const submitHandler = paymentSource.slice(submitStart, submitEnd);
  const resolutionIndex = submitHandler.indexOf("resolveCouponForPreview");
  const demoBranchIndex = submitHandler.indexOf('resolvedCoupon?.kind === "demo"');
  const activationIndex = submitHandler.indexOf("activateDemoRegistration");
  const reservationIndex = submitHandler.indexOf("reserveManagedCoupon");
  const providerIndex = submitHandler.indexOf("ensureRazorpayOrder");

  assert.ok(submitStart >= 0 && submitEnd > submitStart, "submit handler must be present");
  assert.ok(resolutionIndex >= 0, "coupon eligibility must be resolved again during final submit");
  assert.ok(
    demoBranchIndex > resolutionIndex,
    "demo activation must follow final coupon resolution",
  );
  assert.ok(activationIndex > demoBranchIndex, "eligible demo must be activated inside its branch");
  assert.ok(providerIndex > activationIndex, "Razorpay must be reached only after the demo branch");
  assert.match(submitHandler.slice(activationIndex, providerIndex), /return\s*\{/);
  assert.doesNotMatch(submitHandler.slice(activationIndex, providerIndex), /createRazorpayOrder/);
  assert.ok(reservationIndex > demoBranchIndex, "managed coupons must use the reservation path");
  assert.ok(
    providerIndex > reservationIndex,
    "managed coupon reservation must finish before Razorpay",
  );

  const activationStart = paymentSource.indexOf("async function activateDemoRegistration");
  const activationEnd = paymentSource.indexOf("async function dispatchDemoNotifications");
  const activation = paymentSource.slice(activationStart, activationEnd);
  assert.match(activation, /discount_amount:\s*selection\.subtotal/);
  assert.match(activation, /amount_due:\s*0/);
  assert.match(activation, /selected_events:\s*selectedEventsJson\(selection\.selectedEvents\)/);
  assert.match(activation, /payment_method:\s*"not_required"/);
  assert.match(activation, /payment_status:\s*"test_paid"/);
  assert.match(activation, /razorpay_order_id:\s*null/);
  assert.match(activation, /promo_code:\s*DEMO_PROMO_MARKER/);
  assert.doesNotMatch(activation, /promoCode|DEMO_ZERO_COUPON_CODE/);
  assert.match(activation, /existing && isDemoRegistration\(existing\)\) return existing/);
  assert.match(activation, /error\?\.code === "23505"/);
});

test("incorrect demo attempts are persistently rate-limited behind server-only RLS", async () => {
  const migration = await source(
    "supabase/migrations/20260803030000_event_builder_demo_registration.sql",
  );
  assert.match(migration, /create table if not exists public\.demo_coupon_attempts/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /force row level security/i);
  assert.match(migration, /revoke all privileges on table public\.demo_coupon_attempts/i);
  assert.match(migration, /create or replace function public\.consume_demo_coupon_attempt/i);
  assert.match(migration, /p_success/i);
  assert.match(migration, /p_max_attempts/i);
  assert.match(migration, /blocked_until/i);
  assert.match(
    migration,
    /grant execute on function public\.consume_demo_coupon_attempt[\s\S]*service_role/i,
  );
  assert.doesNotMatch(migration, /grant[^;]*demo_coupon_attempts[^;]*(?:anon|authenticated)/i);
});

test("demo confirmation notification jobs are stable and idempotent", async () => {
  const migration = await source(
    "supabase/migrations/20260803030000_event_builder_demo_registration.sql",
  );
  assert.match(migration, /'demo_coupon'/);
  assert.match(migration, /':delegate:demo:v1'/);
  assert.match(migration, /':admin:demo:v1'/);
  assert.match(migration, /on conflict \(dedupe_key\) do nothing/i);
  assert.match(migration, /payment_status\s*=\s*'test_paid'/i);
  assert.match(migration, /payment_method\s*=\s*'not_required'/i);
});

test("successful payment creates exactly one logical user and admin notification", async () => {
  const migration = await source(
    "supabase/migrations/20260803020000_registration_notifications.sql",
  );
  assert.match(
    migration,
    /constraint registration_notification_dedupe_key_unique unique \(dedupe_key\)/,
  );
  assert.match(migration, /'registration:' \|\| new\.id::text \|\| ':delegate:v1'/);
  assert.match(migration, /'registration:' \|\| new\.id::text \|\| ':admin:v1'/);
  assert.match(migration, /on conflict \(dedupe_key\) do nothing/);
});

test("failed payments stay invalid while organiser demos are explicitly non-admission", async () => {
  const [migration, passSource, passCardSource, passRouteSource] = await Promise.all([
    source("supabase/migrations/20260803020000_registration_notifications.sql"),
    source("src/lib/pass.functions.ts"),
    source("src/components/auth/DelegatePassCard.tsx"),
    source("src/routes/pass.$token.tsx"),
  ]);
  assert.match(migration, /if new\.payment_status = 'paid'/);
  assert.match(migration, /new\.payment_status = 'refunded'/);
  assert.match(migration, /status = 'cancelled'/);
  assert.match(passSource, /registration\.payment_status !== "paid"/);
  assert.match(passSource, /state: "demo"/);
  assert.doesNotMatch(passSource, /DEMO_COUPON_ENABLED|DEMO_ZERO_COUPON_CODE/);
  assert.match(passCardSource, /registration\.paymentStatus === "paid"/);
  assert.match(passCardSource, /Demo · not valid for entry/i);
  assert.match(passRouteSource, /Demo pass — do not admit/i);
  assert.match(passRouteSource, /DO NOT ADMIT/);
  assert.doesNotMatch(passRouteSource, /state === "demo"[\s\S]{0,300}Admission permitted/i);
});

test("Profile, ticket and Admin retain the same selected-event pricing fields", async () => {
  const [profileSource, passCardSource, adminSource] = await Promise.all([
    source("src/lib/profile.functions.ts"),
    source("src/components/auth/DelegatePassCard.tsx"),
    source("src/routes/cerebrexia-ops.tsx"),
  ]);

  assert.match(profileSource, /selected_events/);
  assert.match(profileSource, /delegate_pass_included/);
  assert.match(profileSource, /registrationType:\s*row\.registration_type/);
  assert.match(profileSource, /delegatePassIncluded:\s*row\.delegate_pass_included/);
  assert.match(profileSource, /parseRegistrationEventSnapshots\(row\.selected_events\)/);
  assert.match(profileSource, /subtotal:\s*registrationSubtotal/);
  assert.match(profileSource, /discountAmount:\s*row\.discount_amount/);
  assert.doesNotMatch(passCardSource, /registration\.(?:email|phone)/);
  assert.match(passCardSource, /registration\.selectedEvents\.map/);
  assert.match(passCardSource, /registration\.registrationType/);
  assert.match(passCardSource, /registration\.subtotal/);
  assert.match(passCardSource, /registration\.discountAmount/);
  assert.match(adminSource, /parseRegistrationEventSnapshots\(row\.selected_events\)/);
  assert.match(adminSource, /Original subtotal/);
  assert.match(adminSource, /row\.phone/);
});

test("Profile exposes one selectable ticket wallet with view, PDF and share actions", async () => {
  const [profileRoute, ticketClient] = await Promise.all([
    source("src/routes/profile.tsx"),
    source("src/lib/ticket-pdf.client.ts"),
  ]);
  assert.match(profileRoute, /Your passes/);
  assert.match(profileRoute, /role="group"/);
  assert.match(profileRoute, /aria-pressed=\{active\}/);
  assert.match(profileRoute, /Download PDF/);
  assert.match(profileRoute, /Share pass/);
  assert.match(profileRoute, /to="\/pass\/\$token"/);
  assert.match(ticketClient, /QRCode\.toDataURL/);
  assert.match(ticketClient, /generateDelegateTicketPdf/);
  assert.match(ticketClient, /navigator\.canShare/);
});

test("admin online recovery verifies Razorpay server-to-server before approval", async () => {
  const [adminFunctions, adminRoute] = await Promise.all([
    source("src/lib/admin.functions.ts"),
    source("src/routes/cerebrexia-ops.tsx"),
  ]);
  const start = adminFunctions.indexOf("export const approveVerifiedRazorpayPayment");
  const end = adminFunctions.indexOf("export const retryRegistrationNotification");
  const recovery = adminFunctions.slice(start, end);
  assert.match(recovery, /isTrustedAdminRequest\(\)/);
  assert.match(recovery, /await hasAdminSession\(\)/);
  assert.match(recovery, /fetchRazorpayOrder/);
  assert.match(recovery, /fetchRazorpayPayment/);
  assert.match(recovery, /verifyOrderAgainstRegistration/);
  assert.match(recovery, /verifyPaymentAgainstOrder/);
  assert.match(recovery, /markRegistrationPaymentPaid/);
  assert.match(recovery, /registration\.razorpay_recovery_verified/);
  assert.doesNotMatch(recovery, /\.update\(\{\s*payment_status:\s*"paid"/);
  assert.match(adminRoute, /Verify payment &amp; approve/);
  assert.match(adminRoute, /Razorpay Payment ID/);
});

test("live checkout binds signatures to the server order and handles provider failures", async () => {
  const [paymentSource, razorpaySource, formSource] = await Promise.all([
    source("src/lib/payment.functions.ts"),
    source("src/lib/razorpay.server.ts"),
    source("src/components/site/RegistrationForm.tsx"),
  ]);

  const verification = paymentSource.slice(
    paymentSource.indexOf("export const verifyRazorpayPayment"),
  );
  assert.match(verification, /loadRegistrationByOrder\(context\.userId, data\.orderId\)/);
  assert.match(verification, /verifyCheckoutSignature\(serverOrderId/);
  assert.match(verification, /fetchRazorpayOrder\(serverOrderId\)/);
  assert.match(razorpaySource, /payment\.captured === true/);
  assert.doesNotMatch(
    razorpaySource.slice(
      razorpaySource.indexOf("export function verifyPaymentAgainstOrder"),
      razorpaySource.indexOf("export function verifyRefundedPaymentAgainstOrder"),
    ),
    /order\.status === "paid"|order\.amount_paid >= order\.amount/,
  );
  assert.match(formSource, /razorpayCheckout\.on\?\.\("payment\.failed"/);
  assert.match(formSource, /No payment was confirmed and your QR remains locked/);
  assert.match(formSource, /contact: normalizeParticipantPhone\(phone\)/);
  assert.doesNotMatch(formSource, /sequence:\s*\["upi"/);
});

test("outbox retries are concurrent-safe and email errors cannot undo payment", async () => {
  const [migration, paymentSource] = await Promise.all([
    source("supabase/migrations/20260803020000_registration_notifications.sql"),
    source("src/lib/razorpay.server.ts"),
  ]);
  assert.match(migration, /for update skip locked/i);
  assert.match(migration, /status in \('pending', 'failed'\)/);
  assert.match(paymentSource, /notification delivery is pending/i);
  assert.match(paymentSource, /catch \(error\)/);
});

test("resending only creates an email job and preserves Delegate ID and QR", async () => {
  const migration = await source(
    "supabase/migrations/20260803020000_registration_notifications.sql",
  );
  const start = migration.indexOf(
    "create or replace function public.request_delegate_confirmation_resend",
  );
  const end = migration.indexOf(
    "create or replace function public.claim_registration_notification_jobs",
  );
  const resendFunction = migration.slice(start, end);
  assert.match(resendFunction, /interval '10 minutes'/);
  assert.match(resendFunction, /'user_resend'/);
  assert.doesNotMatch(resendFunction, /set\s+delegate_id|set\s+pass_token/i);
});

test("admin recipients and provider credentials remain server environment configuration", async () => {
  const worker = await source("src/lib/registration-notifications.server.ts");
  assert.match(worker, /process\.env\.ADMIN_NOTIFICATION_EMAILS/);
  assert.match(worker, /process\.env\.RESEND_API_KEY/);
  assert.doesNotMatch(worker, /@[a-z0-9.-]+\.(com|in)\b/i);
});

test("the notification worker only delivers explicit demos and carries canonical pricing", async () => {
  const worker = await source("src/lib/registration-notifications.server.ts");
  assert.match(worker, /registration\.payment_status === "test_paid"/);
  assert.match(worker, /registration\.payment_method === "not_required"/);
  assert.match(worker, /job\.source === "demo_coupon"/);
  assert.match(worker, /parseRegistrationEventSnapshots\(registration\.selected_events\)/);
  assert.match(
    worker,
    /registrationSubtotal\(registration\.amount_due, registration\.discount_amount\)/,
  );
  assert.match(worker, /selectedEvents/);
  assert.match(worker, /discountAmount:\s*registration\.discount_amount/);
  assert.match(worker, /demo,/);
});
