import assert from "node:assert/strict";
import test from "node:test";
import {
  auditAction,
  auditLabel,
  auditScalar,
  auditSearchQuery,
  auditTarget,
  visibleAuditDetails,
} from "../src/components/admin/audit-presentation.ts";

test("labels translate known fields only and preserve meaningful punctuation", () => {
  assert.equal(auditAction("coupon.updated"), "Coupon updated");
  assert.equal(auditLabel("codeReplaced"), "Code replaced");
  assert.equal(auditTarget("coupon"), "Coupon");
  for (const text of ["custom[0]", "value (INR)", "toString", "__proto__", "unknown.action"]) {
    assert.equal(auditLabel(text), text);
    assert.equal(auditAction(text), text);
    assert.equal(auditTarget(text), text);
  }
});

test("false, zero, null, empty text and unknown booleans stay distinct", () => {
  assert.equal(auditScalar(false, "codeReplaced"), "No");
  assert.equal(auditScalar(true, "active"), "Yes");
  assert.equal(auditScalar(false, "unknown_flag"), "false");
  assert.equal(auditScalar(0, "amount"), "0");
  assert.equal(auditScalar(1500.75, "amount"), "1500.75");
  assert.equal(auditScalar(null, "reason"), "Not set");
  assert.equal(auditScalar("", "reason"), "Empty text");
  assert.equal(auditScalar(undefined, "reason"), "Not present");
  for (const text of ["[Day 1] (Main gate)", "00120", "<script>alert(1)</script>", "false"]) {
    assert.equal(auditScalar(text, "reason"), text);
  }
});

test("displayed action labels resolve to existing server search values", () => {
  assert.equal(auditSearchQuery("Coupon updated"), "coupon.updated");
  assert.equal(auditSearchQuery("  ORGANISER SIGNED IN  "), "admin.login");
  assert.equal(auditSearchQuery("Sponsor enquiry"), "sponsor");
  assert.equal(auditSearchQuery("example-[A]"), "example-[A]");
});

test("recursive presentation preserves safe values and array order without mutating input", () => {
  const source = {
    displayName: "Offer [A] (students)",
    codeReplaced: false,
    active: true,
    amount: 0,
    reason: "",
    unset: null,
    list: ["[1]", 0, false, null, { amount: 1500.75 }],
    emptyList: [],
    emptyObject: {},
    fifth: "still visible",
  };
  const original = structuredClone(source);
  const result = visibleAuditDetails(source);
  assert.deepEqual(result.value, original);
  assert.deepEqual(source, original);
  assert.equal(result.hasHiddenFields, false);
});

test("confidential-field filtering covers nested objects, arrays and technical source", () => {
  const source = {
    password: "PRIVATE-A",
    secret: "PRIVATE-B",
    accessToken: "PRIVATE-C",
    coupon_code: "PRIVATE-D",
    active: false,
    codeReplaced: true,
    list: [{ nested: { resetToken: "PRIVATE-E", amount: 0 } }, { password: "PRIVATE-F" }],
    coupon: { code: "PRIVATE-G", codeReplaced: true },
    credentials: { apiKey: "PRIVATE-H", id: "Keep [1]" },
  };
  const original = structuredClone(source);
  const result = visibleAuditDetails(source);
  assert.deepEqual(result.value, {
    active: false,
    codeReplaced: true,
    list: [{ nested: { amount: 0 } }, {}],
    coupon: { codeReplaced: true },
    credentials: { id: "Keep [1]" },
  });
  assert.equal(result.hasHiddenFields, true);
  assert.doesNotMatch(JSON.stringify(result.value), /PRIVATE-/);
  assert.match(JSON.stringify(source), /PRIVATE-A/); // Positive control for the leak assertion.
  assert.deepEqual(source, original);
});
