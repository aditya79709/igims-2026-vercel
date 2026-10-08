import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import type { AdminOverview, AdminPage, AdminRecordKind } from "./admin-records";
import { parseAdminAnalytics } from "./admin-records";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { readAdminAccountPage } from "./admin-accounts";

type ReadinessDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & {
      get_admin_overview: { Args: Record<string, never>; Returns: Json };
      get_admin_dashboard_analytics: { Args: Record<string, never>; Returns: Json };
      get_admin_account_details: { Args: { p_user_ids: string[] }; Returns: Json };
      record_email_delivery_receipt: {
        Args: {
          p_event_id: string;
          p_message_id: string;
          p_event_type: string;
          p_created_at: string;
        };
        Returns: undefined;
      };
      get_admin_records: {
        Args: {
          p_kind: string;
          p_query: string;
          p_status: string;
          p_method: string;
          p_offset: number;
          p_limit: number;
          p_before: string;
          p_cursor_created?: string;
          p_cursor_id?: string;
        };
        Returns: Json;
      };
    };
  };
};
const db = supabaseAdmin as unknown as SupabaseClient<ReadinessDatabase>;

export async function loadAdminAccountPage(input: { page: number; pageSize: number }) {
  return readAdminAccountPage(input, {
    listUsers: async (page, perPage) => {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) throw new Error("Signed-in accounts could not be loaded. Please retry.");
      return { users: data.users, total: data.total };
    },
    details: async (ids) => {
      const { data, error } = await db.rpc("get_admin_account_details", { p_user_ids: ids });
      if (error) throw new Error("Account details are unavailable. Please retry.");
      return data;
    },
  });
}

export async function saveEmailReceipt(receipt: {
  eventId: string;
  messageId: string;
  state: string;
  createdAt: string;
}) {
  const { error } = await db
    .rpc("record_email_delivery_receipt", {
      p_event_id: receipt.eventId,
      p_message_id: receipt.messageId,
      p_event_type: receipt.state,
      p_created_at: receipt.createdAt,
    })
    .abortSignal(AbortSignal.timeout(8000));
  if (error) throw new Error("Email receipt persistence failed");
}

export async function loadAdminOverview(): Promise<AdminOverview> {
  const [{ data, error }, analyticsResult] = await Promise.all([
    db.rpc("get_admin_overview", {}).abortSignal(AbortSignal.timeout(8000)),
    db
      .rpc("get_admin_dashboard_analytics", {})
      .abortSignal(AbortSignal.timeout(8000))
      .then(
        (result) => result,
        () => ({ data: null, error: true }),
      ),
  ]);
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      "Complete reporting is unavailable. Apply the readiness database migration before deploying this release.",
    );
  }
  const keys: Array<keyof AdminOverview> = [
    "registrations",
    "paid",
    "pending",
    "failed",
    "demo",
    "cashDue",
    "recordedRevenue",
    "sponsors",
    "newSponsors",
    "notifications",
    "deliveryPending",
    "deliveryFailed",
    "deliverySent",
    "auditEntries",
  ];
  if (keys.some((key) => !Number.isSafeInteger(data[key]) || Number(data[key]) < 0))
    throw new Error("Invalid dashboard totals.");
  const analytics = analyticsResult.error ? null : parseAdminAnalytics(analyticsResult.data);
  return {
    ...(data as unknown as Omit<AdminOverview, "analytics" | "analyticsUnavailableReason">),
    analytics,
    analyticsUnavailableReason: analytics
      ? null
      : "Account and trend analytics are unavailable. Verify the private analytics migration and database connection; existing registration totals remain available.",
  };
}

export async function loadAdminRecordPage<T>(input: {
  kind: AdminRecordKind;
  query: string;
  status: string;
  method: string;
  page: number;
  pageSize: number;
  before?: string;
  cursorCreated?: string;
  cursorId?: string;
}): Promise<AdminPage<T>> {
  const { data, error } = await db
    .rpc("get_admin_records", {
      p_kind: input.kind,
      p_query: input.query,
      p_status: input.status,
      p_method: input.method,
      p_offset: input.cursorId ? 0 : (input.page - 1) * input.pageSize,
      p_limit: input.pageSize,
      p_before: input.before ?? new Date().toISOString(),
      p_cursor_created: input.cursorCreated,
      p_cursor_id: input.cursorId,
    })
    .abortSignal(AbortSignal.timeout(8000));
  if (
    error ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    !Array.isArray(data.records) ||
    !Number.isSafeInteger(data.total)
  ) {
    throw new Error(
      "Records could not be loaded. Check your connection and retry; no data was changed.",
    );
  }
  return {
    records: data.records as T[],
    total: Number(data.total),
    page: input.page,
    pageSize: input.pageSize,
  };
}
