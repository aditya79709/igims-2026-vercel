import test from "node:test";
import assert from "node:assert/strict";
import {
  trustedStaffPreviewOrigin,
  testTeamAllowed,
  testGroupAllowed,
} from "../src/lib/staff-rollout.server.ts";

test("test preview accepts only the exact configured HTTPS deployment origin", () => {
  const env = { STAFF_CHECKIN_TEST_MODE: "true", VERCEL_URL: "example-checkin.vercel.app" };
  assert.equal(trustedStaffPreviewOrigin("https://example-checkin.vercel.app", env), true);
  for (const origin of [
    "http://example-checkin.vercel.app",
    "https://other.vercel.app",
    "https://example-checkin.vercel.app.evil.com",
    "null",
  ])
    assert.equal(trustedStaffPreviewOrigin(origin, env), false);
  assert.equal(trustedStaffPreviewOrigin("https://example-checkin.vercel.app", {}), false);
  assert.equal(
    trustedStaffPreviewOrigin("https://evil.com", { ...env, VERCEL_URL: "evil.com" }),
    false,
  );
});

test("controlled activation denies other team identities and group bookings, including missing configuration", () => {
  const env = {
    STAFF_CHECKIN_TEST_MODE: "true",
    STAFF_CHECKIN_TEST_USERNAME: "cerebrexia-test",
    STAFF_GROUP_TEST_DELEGATE: "CRB26-ABC123",
  };
  assert.equal(testTeamAllowed("cerebrexia-test", env), true);
  assert.equal(testTeamAllowed("raj79", env), false);
  assert.equal(testTeamAllowed(undefined, env), false);
  assert.equal(testTeamAllowed("cerebrexia-test", { STAFF_CHECKIN_TEST_MODE: "true" }), false);
  assert.equal(testGroupAllowed("CRB26-ABC123", env), true);
  assert.equal(testGroupAllowed("CRB26-DEF456", env), false);
  assert.equal(testGroupAllowed("CRB26-ABC123", { STAFF_CHECKIN_TEST_MODE: "true" }), false);
  assert.equal(testTeamAllowed("normal-team", {}), true);
  assert.equal(testGroupAllowed("CRB26-DEF456", {}), true);
});
