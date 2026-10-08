import React from "react";
import { createRoot } from "react-dom/client";
import { AuditRecord } from "../src/components/admin/AuditRecord";
import { AdminPagination } from "../src/components/admin/AdminPagination";
import "../src/components/admin/operations-workspace.css";

// Local browser fixture only. Never imported by application code.
export function mountFixture() {
  const root = createRoot(document.getElementById("fixture"));
  const h = React.createElement;
  const entry = {
    action: "coupon.updated",
    target_type: "coupon",
    target_id: "example-coupon-[A]-00000000-0000-4000-8000-000000000001",
    created_at: "2026-10-03T04:30:00Z",
    details: {
      displayName: "Delegate launch offer [A] (students)",
      codeReplaced: false,
      active: true,
      amount: 1500.75,
      reason: "",
      emptyList: [],
      unset: null,
      list: [
        "[Day 1]",
        0,
        false,
        {
          amount: 0,
          nested: { reason: "<script>window.injected = true</script>", password: "DO-NOT-DISPLAY" },
        },
      ],
    },
  };
  window.__adminRender = (options = {}) =>
    root.render(
      h(
        "main",
        { className: "ops-workspace-page", style: { padding: 20 } },
        h(
          "div",
          { className: "festival-page-content", style: { padding: 0 } },
          h(
            "div",
            { className: "ops-workspace-content" },
            h(AuditRecord, { entry: { ...entry, ...options.entry } }),
          ),
          h(AdminPagination, {
            page: 1,
            pageCount: 2,
            total: 30,
            loading: false,
            error: "",
            loadingLabel: "Loading activity…",
            onPage: () => {},
            onRetry: () => {
              window.__retried = true;
            },
            ...options.pagination,
          }),
        ),
      ),
    );
  window.__adminUnmount = () => root.unmount();
  window.__adminRender();
}
