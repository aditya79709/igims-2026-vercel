import { createHmac } from "node:crypto";

const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;
const GENERIC_COUPON_ERROR =
  "The coupon could not be applied. Check the code or continue without a coupon.";

export type ManagedCouponQuote = {
  couponId: string;
  codeHint: string;
  displayName: string;
  discountType: "fixed" | "percent";
  discountValue: number;
  discountAmount: number;
  amountDue: number;
};

type CouponRpcRow = {
  coupon_id: string;
  code_hint: string;
  display_name: string;
  discount_type: string;
  discount_value: number;
  discount_amount: number;
  amount_due: number;
};

export function couponConfiguration() {
  const hashSecret = process.env.COUPON_HASH_SECRET?.trim() ?? "";
  return {
    hashSecret,
    missing: hashSecret.length >= 32 ? ([] as string[]) : ["COUPON_HASH_SECRET"],
  };
}

export function normalizeManagedCouponCode(value: string) {
  const normalized = value.normalize("NFKC").trim().toUpperCase();
  if (!COUPON_CODE_PATTERN.test(normalized)) {
    throw new Error("Coupon codes must contain 3–32 letters, numbers, hyphens or underscores.");
  }
  return normalized;
}

export function hashManagedCouponCode(value: string) {
  const normalizedCode = normalizeManagedCouponCode(value);
  const configuration = couponConfiguration();
  if (configuration.missing.length) {
    throw new Error("Coupon management is not configured yet.");
  }
  const codeHash = createHmac("sha256", configuration.hashSecret)
    .update(`cerebrexia-coupon-v1|${normalizedCode}`)
    .digest("hex");
  return { normalizedCode, codeHash, codeHint: managedCouponCodeHint(normalizedCode) };
}

export function managedCouponCodeHint(normalizedCode: string) {
  if (normalizedCode.length <= 4) {
    return `${normalizedCode.slice(0, 1)}••${normalizedCode.slice(-1)}`;
  }
  return `${normalizedCode.slice(0, 3)}…${normalizedCode.slice(-2)}`;
}

function mapQuote(row: CouponRpcRow): ManagedCouponQuote {
  if (
    !row?.coupon_id ||
    !row.code_hint ||
    !row.display_name ||
    (row.discount_type !== "fixed" && row.discount_type !== "percent") ||
    !Number.isSafeInteger(row.discount_value) ||
    !Number.isSafeInteger(row.discount_amount) ||
    !Number.isSafeInteger(row.amount_due) ||
    row.discount_amount <= 0 ||
    row.amount_due < 0
  ) {
    throw new Error(GENERIC_COUPON_ERROR);
  }
  return {
    couponId: row.coupon_id,
    codeHint: row.code_hint,
    displayName: row.display_name,
    discountType: row.discount_type,
    discountValue: row.discount_value,
    discountAmount: row.discount_amount,
    amountDue: row.amount_due,
  };
}

function firstRpcRow(value: unknown) {
  return Array.isArray(value) ? (value[0] as CouponRpcRow | undefined) : undefined;
}

export async function previewManagedCoupon(options: {
  code: string;
  userId: string;
  subtotal: number;
}) {
  const { codeHash } = hashManagedCouponCode(options.code);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("preview_registration_coupon", {
    p_code_hash: codeHash,
    p_user_id: options.userId,
    p_subtotal: options.subtotal,
  });
  if (error) {
    console.warn("[Coupon] Preview rejected", error.code);
    throw new Error(GENERIC_COUPON_ERROR);
  }
  const row = firstRpcRow(data);
  if (!row) throw new Error(GENERIC_COUPON_ERROR);
  return mapQuote(row);
}

export async function reserveManagedCoupon(options: {
  code: string;
  userId: string;
  registrationId: string;
  subtotal: number;
}) {
  const { codeHash } = hashManagedCouponCode(options.code);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("reserve_registration_coupon", {
    p_registration_id: options.registrationId,
    p_user_id: options.userId,
    p_code_hash: codeHash,
    p_subtotal: options.subtotal,
  });
  if (error) {
    console.warn("[Coupon] Reservation rejected", error.code);
    throw new Error(GENERIC_COUPON_ERROR);
  }
  const row = firstRpcRow(data);
  if (!row) throw new Error(GENERIC_COUPON_ERROR);
  return mapQuote(row);
}

export async function clearManagedCoupon(options: {
  userId: string;
  registrationId: string;
  subtotal: number;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("clear_registration_coupon_reservation", {
    p_registration_id: options.registrationId,
    p_user_id: options.userId,
    p_subtotal: options.subtotal,
  });
  if (error || data !== true) {
    console.warn("[Coupon] Unable to clear registration coupon", error?.code ?? "empty_result");
    throw new Error("The existing payment price is locked. Contact the organising team for help.");
  }
}

/**
 * Atomically confirms a server-reserved 100% managed coupon. The database
 * rechecks the coupon, registration, account, schedule and zero-value pricing
 * before it activates a real complimentary pass.
 */
export async function confirmManagedComplimentaryCoupon(options: {
  userId: string;
  registrationId: string;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("confirm_complimentary_registration", {
    p_registration_id: options.registrationId,
    p_user_id: options.userId,
  });
  if (error || data !== true) {
    console.warn("[Coupon] Complimentary confirmation rejected", error?.code ?? "empty_result");
    throw new Error(GENERIC_COUPON_ERROR);
  }
}

export { GENERIC_COUPON_ERROR };
