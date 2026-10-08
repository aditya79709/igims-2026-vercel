import assert from "node:assert/strict";
import test from "node:test";

import {
  couponDateTimeLocal,
  couponDateTimeLocalToIso,
  couponIsoToDateTimeLocal,
  defaultComplimentaryExpiryLocal,
  validateCouponSchedule,
} from "../src/lib/coupon-schedule.ts";

test("coupon time controls convert 12 AM, 12 PM and evening times correctly", () => {
  assert.equal(
    couponDateTimeLocal({ date: "2026-08-03", hour: "12", minute: "05", period: "AM" }),
    "2026-08-03T00:05",
  );
  assert.equal(
    couponDateTimeLocal({ date: "2026-08-03", hour: "12", minute: "05", period: "PM" }),
    "2026-08-03T12:05",
  );
  assert.equal(
    couponDateTimeLocal({ date: "2026-08-03", hour: "10", minute: "11", period: "PM" }),
    "2026-08-03T22:11",
  );
});

test("coupon schedule parsing rejects partial and impossible dates without throwing", () => {
  assert.equal(couponDateTimeLocalToIso("2026-08-03T10:"), null);
  assert.equal(couponDateTimeLocalToIso("2026-02-30T10:11"), null);
  assert.doesNotThrow(() => couponDateTimeLocalToIso("not-a-date"));
  assert.match(couponDateTimeLocalToIso("2026-08-03T10:11") ?? "", /T/);
});

test("100% coupons require a future expiry within 31 days", () => {
  const now = new Date("2026-08-03T08:30:00.000Z");
  const withinLimit = couponIsoToDateTimeLocal(
    new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  );
  const beyondLimit = couponIsoToDateTimeLocal(
    new Date(now.getTime() + 32 * 24 * 60 * 60 * 1000).toISOString(),
  );

  assert.match(
    validateCouponSchedule({
      startsAt: "",
      endsAt: "",
      complimentary: true,
      active: true,
      now,
    }) ?? "",
    /needs an expiry/i,
  );
  assert.equal(
    validateCouponSchedule({
      startsAt: "",
      endsAt: withinLimit,
      complimentary: true,
      active: true,
      now,
    }),
    null,
  );
  assert.match(
    validateCouponSchedule({
      startsAt: "",
      endsAt: beyondLimit,
      complimentary: true,
      active: true,
      now,
    }) ?? "",
    /within 31 days/i,
  );
});

test("the automatic complimentary expiry is a valid date about 30 days ahead", () => {
  const now = new Date("2026-08-03T08:30:00.000Z");
  const expiry = couponDateTimeLocalToIso(defaultComplimentaryExpiryLocal(now));
  assert.ok(expiry);
  const difference = new Date(expiry).getTime() - now.getTime();
  assert.ok(difference > 29 * 24 * 60 * 60 * 1000);
  assert.ok(difference <= 30 * 24 * 60 * 60 * 1000);
});
