export type CouponMeridiem = "AM" | "PM";

export type CouponDateTimeParts = {
  date: string;
  hour: string;
  minute: string;
  period: CouponMeridiem;
};

const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

const pad = (value: number) => String(value).padStart(2, "0");

export function couponIsoToDateTimeLocal(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function couponDateTimeParts(
  value: string,
  defaults: Pick<CouponDateTimeParts, "hour" | "minute" | "period"> = {
    hour: "12",
    minute: "00",
    period: "PM",
  },
): CouponDateTimeParts {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);
  if (!match) return { date: "", ...defaults };

  const hour24 = Number(match[4]);
  return {
    date: `${match[1]}-${match[2]}-${match[3]}`,
    hour: pad(hour24 % 12 || 12),
    minute: match[5],
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

export function couponDateTimeLocal(parts: CouponDateTimeParts) {
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(parts.date) ||
    !Number.isInteger(hour) ||
    hour < 1 ||
    hour > 12 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    return "";
  }

  const hour24 = parts.period === "AM" ? hour % 12 : (hour % 12) + 12;
  return `${parts.date}T${pad(hour24)}:${pad(minute)}`;
}

export function couponDateTimeLocalToIso(value: string) {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }
  return date.toISOString();
}

export function defaultComplimentaryExpiryLocal(now = new Date()) {
  return couponIsoToDateTimeLocal(new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString());
}

export function validateCouponSchedule(options: {
  startsAt: string;
  endsAt: string;
  complimentary: boolean;
  active: boolean;
  now?: Date;
}) {
  const now = options.now ?? new Date();
  const startsAt = options.startsAt ? couponDateTimeLocalToIso(options.startsAt) : null;
  const endsAt = options.endsAt ? couponDateTimeLocalToIso(options.endsAt) : null;

  if (options.startsAt && !startsAt) return "Choose a complete, valid start date and time.";
  if (options.endsAt && !endsAt) return "Choose a complete, valid end date and time.";
  if (options.complimentary && !endsAt) {
    return "A 100% complimentary coupon needs an expiry date and time.";
  }

  const startTime = startsAt ? new Date(startsAt).getTime() : now.getTime();
  const endTime = endsAt ? new Date(endsAt).getTime() : null;
  if (endTime !== null && startsAt && endTime <= startTime) {
    return "Coupon expiry must be after its start date and time.";
  }
  if (options.active && endTime !== null && endTime <= now.getTime()) {
    return "An active coupon needs an expiry date and time in the future.";
  }
  if (options.complimentary && endTime !== null && endTime > startTime + 31 * 24 * 60 * 60 * 1000) {
    return "A 100% complimentary coupon must expire within 31 days of its start.";
  }
  return null;
}
