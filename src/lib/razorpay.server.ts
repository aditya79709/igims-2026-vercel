import { createHmac, timingSafeEqual } from "node:crypto";

const RAZORPAY_API = "https://api.razorpay.com/v1";
const RAZORPAY_TIMEOUT_MS = 10_000;

export type RazorpayOrder = {
  id: string;
  amount: number;
  amount_paid: number;
  currency: string;
  receipt: string;
  status: string;
};

export type RazorpayPayment = {
  id: string;
  amount: number;
  amount_refunded?: number;
  currency: string;
  order_id: string;
  refund_status?: "partial" | "full" | null;
  status: string;
  captured: boolean;
};

type RegistrationPaymentRow = {
  delegate_id: string;
  user_id: string | null;
  amount_due: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_status: string;
  pass_token: string;
};

export function razorpayConfiguration() {
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";
  const missing: string[] = [];

  if (!keyId) missing.push("RAZORPAY_KEY_ID");
  if (!keySecret) missing.push("RAZORPAY_KEY_SECRET");

  return {
    keyId,
    keySecret,
    webhookSecret,
    missing,
    testMode: keyId.startsWith("rzp_test_"),
    checkoutConfigured: missing.length === 0,
    webhookConfigured: Boolean(webhookSecret),
  };
}

function basicAuthorization(keyId: string, keySecret: string) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

async function razorpayRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const configuration = razorpayConfiguration();
  if (!configuration.keyId || !configuration.keySecret) {
    throw new Error("Razorpay is not configured.");
  }

  const headers = new Headers(init?.headers);
  headers.set("Authorization", basicAuthorization(configuration.keyId, configuration.keySecret));
  if (init?.body) headers.set("Content-Type", "application/json");

  const response = await fetch(`${RAZORPAY_API}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(RAZORPAY_TIMEOUT_MS),
  });

  if (!response.ok) {
    // Provider bodies can contain payment metadata. Keep logs useful without
    // copying any customer or provider payload into the application log.
    console.error(`[Razorpay] Request failed (${response.status})`);
    throw new Error("Razorpay could not complete the payment request.");
  }

  return (await response.json()) as T;
}

export async function createRazorpayOrder(amountInRupees: number, delegateId: string) {
  if (!Number.isSafeInteger(amountInRupees) || amountInRupees <= 0) {
    throw new Error("The Delegate Registration fee is not configured correctly.");
  }

  return razorpayRequest<RazorpayOrder>("/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: amountInRupees * 100,
      currency: "INR",
      receipt: delegateId,
      notes: { delegate_id: delegateId, event: "CEREBREXIA 2026" },
    }),
  });
}

export function fetchRazorpayOrder(orderId: string) {
  return razorpayRequest<RazorpayOrder>(`/orders/${encodeURIComponent(orderId)}`);
}

export function fetchRazorpayPayment(paymentId: string) {
  return razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`);
}

function safeEqualHex(actual: string, expected: string) {
  if (!/^[a-f0-9]+$/i.test(actual) || actual.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  const { keySecret } = razorpayConfiguration();
  if (!keySecret) return false;
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(signature, expected);
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const { webhookSecret } = razorpayConfiguration();
  if (!webhookSecret) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqualHex(signature, expected);
}

async function registrationForOrder(order: RazorpayOrder, delegateId = order.receipt) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("registrations")
    .select(
      "delegate_id, user_id, amount_due, razorpay_order_id, razorpay_payment_id, payment_status, pass_token",
    )
    .eq("delegate_id", delegateId)
    .maybeSingle();

  if (error) {
    console.error("[Payment] Unable to load the registration for an order", error);
    throw new Error("The registration could not be verified.");
  }
  return data as RegistrationPaymentRow | null;
}

export async function verifyOrderAgainstRegistration(
  order: RazorpayOrder,
  delegateId = order.receipt,
  expectedUserId?: string,
  options?: { allowRefunded?: boolean },
) {
  const registration = await registrationForOrder(order, delegateId);
  if (!registration) return { ok: false as const };

  return {
    ok:
      registration.delegate_id === order.receipt &&
      registration.razorpay_order_id === order.id &&
      (!expectedUserId || registration.user_id === expectedUserId) &&
      order.currency === "INR" &&
      order.amount === registration.amount_due * 100 &&
      (options?.allowRefunded === true || registration.payment_status !== "refunded"),
    registration,
  };
}

export function verifyPaymentAgainstOrder(payment: RazorpayPayment, order: RazorpayOrder) {
  // A captured payment entity, fetched directly from Razorpay and matched to
  // the exact server-created order, is authoritative. The separate order
  // status and amount_paid fields can briefly lag immediately after capture.
  return (
    payment.order_id === order.id &&
    payment.currency === "INR" &&
    payment.amount === order.amount &&
    payment.captured === true &&
    payment.status === "captured"
  );
}

export function verifyRefundedPaymentAgainstOrder(payment: RazorpayPayment, order: RazorpayOrder) {
  const fullyRefunded =
    payment.status === "refunded" ||
    payment.refund_status === "full" ||
    (typeof payment.amount_refunded === "number" && payment.amount_refunded >= payment.amount);

  return (
    payment.order_id === order.id &&
    payment.currency === "INR" &&
    payment.amount === order.amount &&
    payment.captured === true &&
    fullyRefunded &&
    order.amount_paid >= order.amount &&
    order.status === "paid"
  );
}

export async function markRegistrationPaymentPaid(
  delegateId: string,
  orderId: string,
  paymentId: string,
  expectedUserId?: string,
) {
  const configuration = razorpayConfiguration();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let existingQuery = supabaseAdmin
    .from("registrations")
    .select("id, user_id, payment_status, razorpay_payment_id, pass_token")
    .eq("delegate_id", delegateId)
    .eq("razorpay_order_id", orderId);
  if (expectedUserId) existingQuery = existingQuery.eq("user_id", expectedUserId);
  const { data: existing, error: existingError } = await existingQuery.maybeSingle();

  if (existingError || !existing) {
    throw new Error("The payment is not linked to this Delegate Registration.");
  }
  if (existing.payment_status === "refunded") {
    throw new Error("A refunded registration cannot be reactivated.");
  }
  if (existing.razorpay_payment_id && existing.razorpay_payment_id !== paymentId) {
    throw new Error("A different payment is already linked to this registration.");
  }

  const targetStatus = configuration.testMode ? "test_paid" : "paid";
  if (existing.payment_status === targetStatus && existing.razorpay_payment_id === paymentId) {
    if (!configuration.testMode) await deliverRegistrationNotifications(existing.id);
    return {
      passToken: configuration.testMode ? null : existing.pass_token,
      testMode: configuration.testMode,
    };
  }

  let updateQuery = supabaseAdmin
    .from("registrations")
    .update({
      payment_status: targetStatus,
      razorpay_payment_id: paymentId,
      paid_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .eq("razorpay_order_id", orderId)
    .in("payment_status", ["pending", "failed"]);
  if (expectedUserId) updateQuery = updateQuery.eq("user_id", expectedUserId);
  const { data, error } = await updateQuery.select("pass_token").maybeSingle();

  if (!data) {
    let settledQuery = supabaseAdmin
      .from("registrations")
      .select("user_id, payment_status, razorpay_payment_id, pass_token")
      .eq("id", existing.id)
      .eq("razorpay_order_id", orderId);
    if (expectedUserId) settledQuery = settledQuery.eq("user_id", expectedUserId);
    const { data: settled, error: settledError } = await settledQuery.maybeSingle();
    if (
      !settledError &&
      settled?.payment_status === targetStatus &&
      settled.razorpay_payment_id === paymentId
    ) {
      if (!configuration.testMode) await deliverRegistrationNotifications(existing.id);
      return {
        passToken: configuration.testMode ? null : settled.pass_token,
        testMode: configuration.testMode,
      };
    }
  }

  if (error || !data) {
    console.error("[Payment] Unable to activate registration", error);
    throw new Error("Payment was verified but the Delegate Registration could not be activated.");
  }
  if (!configuration.testMode) await deliverRegistrationNotifications(existing.id);
  return {
    passToken: configuration.testMode ? null : data.pass_token,
    testMode: configuration.testMode,
  };
}

async function deliverRegistrationNotifications(registrationId: string) {
  try {
    const { prepareAndDispatchRegistrationNotifications } =
      await import("@/lib/registration-notifications.server");
    await prepareAndDispatchRegistrationNotifications(registrationId);
  } catch (error) {
    // Delivery must never roll back an otherwise verified payment. The durable
    // worker and the Admin retry control can safely recover the same jobs.
    console.error("[Payment] Registration confirmed; notification delivery is pending", error);
  }
}

export async function markRegistrationPaymentFailed(orderId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("registrations")
    .update({ payment_status: "failed" })
    .eq("razorpay_order_id", orderId)
    .eq("payment_status", "pending");
  if (error) throw new Error("The failed payment status could not be saved.");
}

export async function markRegistrationPaymentRefunded(payment: RazorpayPayment) {
  const fullyRefunded =
    payment.status === "refunded" ||
    payment.refund_status === "full" ||
    (typeof payment.amount_refunded === "number" && payment.amount_refunded >= payment.amount);
  if (!fullyRefunded) return { refunded: false as const };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing, error: readError } = await supabaseAdmin
    .from("registrations")
    .select("id, payment_status")
    .eq("razorpay_payment_id", payment.id)
    .eq("razorpay_order_id", payment.order_id)
    .maybeSingle();
  if (readError || !existing) {
    throw new Error("The refunded payment is not linked to a Delegate Registration.");
  }
  if (existing.payment_status === "refunded") return { refunded: true as const };

  const { data, error } = await supabaseAdmin
    .from("registrations")
    .update({ payment_status: "refunded" })
    .eq("id", existing.id)
    .in("payment_status", ["paid", "test_paid"])
    .select("id")
    .maybeSingle();
  if (!data) {
    const { data: settled, error: settledError } = await supabaseAdmin
      .from("registrations")
      .select("payment_status")
      .eq("id", existing.id)
      .maybeSingle();
    if (!settledError && settled?.payment_status === "refunded") {
      return { refunded: true as const };
    }
  }
  if (error || !data) {
    console.error("[Payment] Unable to revoke the refunded Delegate Pass", error);
    throw new Error("The refund was verified but the Delegate Pass could not be revoked.");
  }
  return { refunded: true as const };
}
