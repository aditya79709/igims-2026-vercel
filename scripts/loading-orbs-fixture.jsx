import React from "react";
import { createRoot } from "react-dom/client";
import { LoadingOrb } from "../src/components/ui/loading-orb";
import { AdminPagination } from "../src/components/admin/AdminPagination";
import { GoogleSignInCard } from "../src/components/auth/GoogleSignInCard";
import { DelegatePassCard } from "../src/components/auth/DelegatePassCard";

// Test-only, served by Vite. Not imported by application code or production bundles.
export function mountFixture() {
  const h = React.createElement;
  const root = createRoot(document.getElementById("fixture"));
  window.__orbRender = (opts = {}) => {
    const { mode = "generic", pending = true, error = "", theme = "dark", paused = false } = opts;
    const orb = (size) => h(LoadingOrb, { size, theme, paused });
    const registration = {
      bookingIntentId: "local-orb-check",
      delegateId: "CRB26-DEMO01",
      passToken: "preview-local-orb-token",
      festEdition: "CEREBREXIA 2026",
      fullName: "Local UI Test",
      phone: "+91 00000 00000",
      college: "Local fixture",
      registrationType: "Delegate Pass",
      delegatePassIncluded: true,
      selectedEvents: [],
      subtotal: 1199,
      discountAmount: 0,
      amountDue: 1199,
      paymentMethod: "not_required",
      paymentStatus: opts.locked ? "pending" : "test_paid",
      isDemo: true,
      confirmationEmailStatus: null,
      createdAt: "2026-10-02T00:00:00Z",
    };
    let content;
    if (mode === "pagination")
      content = h(AdminPagination, {
        page: 1,
        pageCount: 2,
        total: 25,
        loading: pending,
        error,
        onPage: () => {},
        onRetry: () => {},
      });
    else if (mode === "signin")
      content = h(GoogleSignInCard, {
        account: { status: "signed-out", busy: pending, error, signInWithGoogle: () => {} },
      });
    else if (mode === "pass") content = h(DelegatePassCard, { registration });
    else
      content = h(
        "section",
        { style: { display: "grid", gap: 24, textAlign: "center" } },
        pending
          ? h(
              "div",
              {
                role: "status",
                "aria-busy": true,
                style: { display: "grid", justifyItems: "center", gap: 20 },
              },
              orb(64),
              h("h1", { style: { fontSize: 28 } }, "Fetching your passes…"),
            )
          : h("p", { role: error ? "alert" : "status" }, error || "Your passes are ready"),
        h(
          "button",
          {
            disabled: pending,
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              minHeight: 48,
              borderRadius: 12,
              background: "#c71927",
              color: "#f5f2ed",
            },
          },
          pending ? orb(20) : null,
          pending ? "Preparing secure checkout…" : "Continue",
        ),
      );
    root.render(content);
  };
  window.__orbUnmount = () => root.unmount();
  window.__orbConfigureQr = async (fail = false) => {
    const qr = (await import("qrcode")).default;
    const original = qr.toDataURL;
    window.__orbQrFail = fail;
    qr.toDataURL = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (window.__orbQrFail) throw new Error("Synthetic local QR failure");
      return original(...args);
    };
  };
}
