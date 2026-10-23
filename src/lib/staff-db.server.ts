import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type StaffFunctions = {
  pass_admission_days: { Args: { p_owner: string; p_delegate: string }; Returns: Json };
  admin_scan_page_filtered: {
    Args: { p_page: number; p_event: string; p_date: string | null; p_gate: string; p_staff: string | null; p_query: string };
    Returns: Json;
  };
  group_roster_view: { Args: { p_delegate: string; p_owner: string | null }; Returns: Json };
  save_group_roster: {
    Args: { p_delegate: string; p_owner: string; p_version: number; p_members: Json };
    Returns: undefined;
  };
  approve_group_roster: {
    Args: { p_actor: string; p_delegate: string; p_version: number };
    Returns: undefined;
  };
  member_pass_status: { Args: { p_token: string }; Returns: Json };
  consume_staff_attempt: {
    Args: { p_key: string; p_max: number; p_seconds: number };
    Returns: boolean;
  };
  staff_login_record: { Args: { p_username: string }; Returns: Json };
  start_staff_session: {
    Args: { p_staff: string; p_expected_hash: string; p_token_hash: string };
    Returns: boolean;
  };
  staff_password_context: { Args: { p_hash: string }; Returns: Json };
  end_staff_session: { Args: { p_hash: string }; Returns: undefined };
  admin_manage_staff: {
    Args: { p_actor: string; p_action: string; p_id: string | null; p_values: Json };
    Returns: string;
  };
  admin_staff_page: { Args: { p_page: number; p_query: string }; Returns: Json };
  admin_scan_page: { Args: { p_page: number; p_event: string }; Returns: Json };
  redeem_staff_admission: {
    Args: {
      p_session_hash: string;
      p_event: string;
      p_gate: string;
      p_token: string | null;
      p_hash: string;
    };
    Returns: Json;
  };
};
type StaffDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & StaffFunctions;
  };
};
export const staffDb = supabaseAdmin as unknown as SupabaseClient<StaffDatabase>;
