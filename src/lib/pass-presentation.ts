/** Presentation never grants admission; the scan endpoint rechecks the database. */
export function passCanDisplayQr(registration: {
  paymentStatus: string;
  paymentMethod: string;
  passToken: string | null;
  delegateId: string | null;
  isDemo: boolean;
}) {
  const demo =
    registration.isDemo &&
    registration.paymentStatus === "test_paid" &&
    registration.paymentMethod === "not_required";
  return Boolean(
    registration.passToken &&
    registration.delegateId &&
    (registration.paymentStatus === "paid" || demo),
  );
}

/** Four-module quiet zone; no artwork, gradients or animation inside the code. */
export const PASS_QR_OPTIONS = {
  width: 720,
  margin: 4,
  errorCorrectionLevel: "M" as const,
  color: { dark: "#08090d", light: "#ffffff" },
};

export function passWalletKey(registration: {
  bookingIntentId: string | null;
  delegateId: string | null;
  createdAt: string;
}) {
  return (
    registration.bookingIntentId ?? registration.delegateId ?? `created-${registration.createdAt}`
  );
}
