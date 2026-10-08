export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      admin_security_state: {
        Row: {
          password_changed_at: string | null;
          password_hash: string | null;
          session_version: number;
          singleton: boolean;
          updated_at: string;
        };
        Insert: {
          password_changed_at?: string | null;
          password_hash?: string | null;
          session_version?: number;
          singleton?: boolean;
          updated_at?: string;
        };
        Update: {
          password_changed_at?: string | null;
          password_hash?: string | null;
          session_version?: number;
          singleton?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_recovery_challenges: {
        Row: {
          account_fingerprint: string;
          attempts: number;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          max_attempts: number;
          network_fingerprint: string;
          otp_hash: string;
          reset_token_expires_at: string | null;
          reset_token_hash: string | null;
          verified_at: string | null;
        };
        Insert: {
          account_fingerprint: string;
          attempts?: number;
          consumed_at?: string | null;
          created_at?: string;
          expires_at: string;
          id?: string;
          max_attempts?: number;
          network_fingerprint: string;
          otp_hash: string;
          reset_token_expires_at?: string | null;
          reset_token_hash?: string | null;
          verified_at?: string | null;
        };
        Update: {
          account_fingerprint?: string;
          attempts?: number;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          max_attempts?: number;
          network_fingerprint?: string;
          otp_hash?: string;
          reset_token_expires_at?: string | null;
          reset_token_hash?: string | null;
          verified_at?: string | null;
        };
        Relationships: [];
      };
      admin_recovery_rate_limits: {
        Row: {
          action: string;
          attempts: number;
          blocked_until: string | null;
          fingerprint: string;
          updated_at: string;
          window_started_at: string;
        };
        Insert: {
          action: string;
          attempts?: number;
          blocked_until?: string | null;
          fingerprint: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          action?: string;
          attempts?: number;
          blocked_until?: string | null;
          fingerprint?: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      admin_login_attempts: {
        Row: {
          attempts: number;
          blocked_until: string | null;
          fingerprint: string;
          updated_at: string;
          window_started_at: string;
        };
        Insert: {
          attempts?: number;
          blocked_until?: string | null;
          fingerprint: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          attempts?: number;
          blocked_until?: string | null;
          fingerprint?: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      admin_audit_log: {
        Row: {
          action: string;
          created_at: string;
          details: Json;
          id: string;
          target_id: string | null;
          target_type: string;
        };
        Insert: {
          action: string;
          created_at?: string;
          details?: Json;
          id?: string;
          target_id?: string | null;
          target_type: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          details?: Json;
          id?: string;
          target_id?: string | null;
          target_type?: string;
        };
        Relationships: [];
      };
      coupon_redemptions: {
        Row: {
          code_hint: string;
          committed_at: string | null;
          coupon_id: string;
          created_at: string;
          delegate_id: string;
          discount_amount: number;
          discount_type: string;
          discount_value: number;
          fest_edition: string;
          final_amount: number;
          id: string;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          redeemed_at: string | null;
          refunded_at: string | null;
          registration_id: string | null;
          released_at: string | null;
          reserved_at: string;
          status: string;
          subtotal_amount: number;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          code_hint: string;
          committed_at?: string | null;
          coupon_id: string;
          created_at?: string;
          delegate_id: string;
          discount_amount: number;
          discount_type: string;
          discount_value: number;
          fest_edition: string;
          final_amount: number;
          id?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          redeemed_at?: string | null;
          refunded_at?: string | null;
          registration_id?: string | null;
          released_at?: string | null;
          reserved_at?: string;
          status?: string;
          subtotal_amount: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          code_hint?: string;
          committed_at?: string | null;
          coupon_id?: string;
          created_at?: string;
          delegate_id?: string;
          discount_amount?: number;
          discount_type?: string;
          discount_value?: number;
          fest_edition?: string;
          final_amount?: number;
          id?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          redeemed_at?: string | null;
          refunded_at?: string | null;
          registration_id?: string | null;
          released_at?: string | null;
          reserved_at?: string;
          status?: string;
          subtotal_amount?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupon_redemptions_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: false;
            referencedRelation: "registrations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupon_redemptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          archived_at: string | null;
          code_hash: string;
          code_hint: string;
          created_at: string;
          description: string | null;
          discount_type: string;
          discount_value: number;
          display_name: string;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          maximum_discount: number | null;
          minimum_subtotal: number;
          per_user_limit: number;
          starts_at: string | null;
          updated_at: string;
          usage_limit: number | null;
        };
        Insert: {
          archived_at?: string | null;
          code_hash: string;
          code_hint: string;
          created_at?: string;
          description?: string | null;
          discount_type: string;
          discount_value: number;
          display_name: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          maximum_discount?: number | null;
          minimum_subtotal?: number;
          per_user_limit?: number;
          starts_at?: string | null;
          updated_at?: string;
          usage_limit?: number | null;
        };
        Update: {
          archived_at?: string | null;
          code_hash?: string;
          code_hint?: string;
          created_at?: string;
          description?: string | null;
          discount_type?: string;
          discount_value?: number;
          display_name?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          maximum_discount?: number | null;
          minimum_subtotal?: number;
          per_user_limit?: number;
          starts_at?: string | null;
          updated_at?: string;
          usage_limit?: number | null;
        };
        Relationships: [];
      };
      demo_coupon_attempts: {
        Row: {
          attempts: number;
          blocked_until: string | null;
          fingerprint: string;
          updated_at: string;
          window_started_at: string;
        };
        Insert: {
          attempts?: number;
          blocked_until?: string | null;
          fingerprint: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          attempts?: number;
          blocked_until?: string | null;
          fingerprint?: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      payment_webhook_events: {
        Row: {
          error_message: string | null;
          event_key: string;
          event_type: string;
          id: string;
          payload_hash: string;
          processing_token: string;
          processed_at: string | null;
          provider: string;
          received_at: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          error_message?: string | null;
          event_key: string;
          event_type: string;
          id?: string;
          payload_hash: string;
          processing_token?: string;
          processed_at?: string | null;
          provider?: string;
          received_at?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          error_message?: string | null;
          event_key?: string;
          event_type?: string;
          id?: string;
          payload_hash?: string;
          processing_token?: string;
          processed_at?: string | null;
          provider?: string;
          received_at?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      registration_notification_outbox: {
        Row: {
          attempt_count: number;
          created_at: string;
          dedupe_key: string;
          delivery_payload: Json | null;
          delivery_state: string;
          delivery_event_at: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          locked_at: string | null;
          max_attempts: number;
          next_attempt_at: string;
          processing_token: string | null;
          provider: string;
          provider_message_id: string | null;
          provider_first_attempt_at: string | null;
          registration_id: string;
          sent_at: string | null;
          source: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          attempt_count?: number;
          created_at?: string;
          dedupe_key: string;
          delivery_payload?: Json | null;
          delivery_state?: string;
          delivery_event_at?: string | null;
          id?: string;
          kind: string;
          last_error?: string | null;
          locked_at?: string | null;
          max_attempts?: number;
          next_attempt_at?: string;
          processing_token?: string | null;
          provider?: string;
          provider_message_id?: string | null;
          provider_first_attempt_at?: string | null;
          registration_id: string;
          sent_at?: string | null;
          source: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          attempt_count?: number;
          created_at?: string;
          dedupe_key?: string;
          delivery_payload?: Json | null;
          delivery_state?: string;
          delivery_event_at?: string | null;
          id?: string;
          kind?: string;
          last_error?: string | null;
          locked_at?: string | null;
          max_attempts?: number;
          next_attempt_at?: string;
          processing_token?: string | null;
          provider?: string;
          provider_message_id?: string | null;
          provider_first_attempt_at?: string | null;
          registration_id?: string;
          sent_at?: string | null;
          source?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registration_notification_outbox_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: false;
            referencedRelation: "registrations";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          city: string;
          college: string;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          profile_image_url: string | null;
          updated_at: string;
          year_of_study: string;
        };
        Insert: {
          city: string;
          college: string;
          created_at?: string;
          email: string;
          full_name: string;
          id: string;
          profile_image_url?: string | null;
          updated_at?: string;
          year_of_study: string;
        };
        Update: {
          city?: string;
          college?: string;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          profile_image_url?: string | null;
          updated_at?: string;
          year_of_study?: string;
        };
        Relationships: [];
      };
      registrations: {
        Row: {
          accommodation_choice: string;
          college: string;
          confirmation_email_last_requested_at: string | null;
          consent_accepted_at: string | null;
          coupon_id: string | null;
          created_at: string;
          delegate_id: string;
          delegate_pass_included: boolean;
          discount_amount: number;
          email: string;
          fest_edition: string;
          full_name: string;
          group_size: number;
          id: string;
          amount_due: number;
          booking_intent_id: string | null;
          client_fingerprint: string | null;
          notes: string | null;
          payment_method: string;
          payment_attempt_id: string | null;
          payment_attempt_started_at: string | null;
          payment_status: string;
          phone: string | null;
          promo_code: string | null;
          refund_policy_accepted_at: string | null;
          pass_token: string;
          paid_at: string | null;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          registration_type: string;
          selected_events: Json;
          selected_pronites: Json;
          terms_accepted_at: string | null;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          accommodation_choice?: string;
          college: string;
          confirmation_email_last_requested_at?: string | null;
          consent_accepted_at?: string | null;
          coupon_id?: string | null;
          created_at?: string;
          delegate_id?: string;
          delegate_pass_included?: boolean;
          discount_amount?: number;
          email: string;
          fest_edition?: string;
          full_name: string;
          group_size?: number;
          id?: string;
          amount_due?: number;
          booking_intent_id?: string | null;
          client_fingerprint?: string | null;
          notes?: string | null;
          payment_method?: string;
          payment_attempt_id?: string | null;
          payment_attempt_started_at?: string | null;
          payment_status?: string;
          phone?: string | null;
          promo_code?: string | null;
          refund_policy_accepted_at?: string | null;
          pass_token?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          registration_type?: string;
          selected_events?: Json;
          selected_pronites?: Json;
          terms_accepted_at?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          accommodation_choice?: string;
          college?: string;
          confirmation_email_last_requested_at?: string | null;
          consent_accepted_at?: string | null;
          coupon_id?: string | null;
          created_at?: string;
          delegate_id?: string;
          delegate_pass_included?: boolean;
          discount_amount?: number;
          email?: string;
          fest_edition?: string;
          full_name?: string;
          group_size?: number;
          id?: string;
          amount_due?: number;
          booking_intent_id?: string | null;
          client_fingerprint?: string | null;
          notes?: string | null;
          payment_method?: string;
          payment_attempt_id?: string | null;
          payment_attempt_started_at?: string | null;
          payment_status?: string;
          phone?: string | null;
          promo_code?: string | null;
          refund_policy_accepted_at?: string | null;
          pass_token?: string;
          paid_at?: string | null;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          registration_type?: string;
          selected_events?: Json;
          selected_pronites?: Json;
          terms_accepted_at?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "registrations_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registrations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sponsor_inquiries: {
        Row: {
          admin_notes: string | null;
          budget_range: string | null;
          consent: boolean;
          contact_name: string;
          created_at: string;
          id: string;
          interest: string;
          last_contacted_at: string | null;
          message: string;
          organisation: string;
          phone: string;
          status: string;
          submission_intent_id: string;
          updated_at: string;
          work_email: string;
        };
        Insert: {
          admin_notes?: string | null;
          budget_range?: string | null;
          consent?: boolean;
          contact_name: string;
          created_at?: string;
          id?: string;
          interest: string;
          last_contacted_at?: string | null;
          message: string;
          organisation: string;
          phone: string;
          status?: string;
          submission_intent_id: string;
          updated_at?: string;
          work_email: string;
        };
        Update: {
          admin_notes?: string | null;
          budget_range?: string | null;
          consent?: boolean;
          contact_name?: string;
          created_at?: string;
          id?: string;
          interest?: string;
          last_contacted_at?: string | null;
          message?: string;
          organisation?: string;
          phone?: string;
          status?: string;
          submission_intent_id?: string;
          updated_at?: string;
          work_email?: string;
        };
        Relationships: [];
      };
      sponsor_inquiry_attempts: {
        Row: {
          attempts: number;
          fingerprint: string;
          updated_at: string;
          window_started_at: string;
        };
        Insert: {
          attempts?: number;
          fingerprint: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          attempts?: number;
          fingerprint?: string;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      site_announcements: {
        Row: {
          created_at: string;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          link_label: string | null;
          link_url: string | null;
          message: string;
          starts_at: string;
          tone: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          link_label?: string | null;
          link_url?: string | null;
          message: string;
          starts_at?: string;
          tone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          link_label?: string | null;
          link_url?: string | null;
          message?: string;
          starts_at?: string;
          tone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      staff_admission_context: {
        Args: { p_staff: string };
        Returns: Json;
      };
      redeem_admission: {
        Args: {
          p_staff: string;
          p_event: string;
          p_gate: string;
          p_token: string | null;
          p_hash: string;
        };
        Returns: Json;
      };
      issue_registration_admissions: {
        Args: { p_registration_id: string };
        Returns: undefined;
      };
      get_admin_coupon_metrics: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accounted_count: number;
          coupon_id: string;
          max_user_count: number;
          redeemed_count: number;
          refunded_count: number;
          reserved_count: number;
        }[];
      };
      consume_admin_login_attempt: {
        Args: {
          p_fingerprint: string;
          p_max_attempts?: number;
          p_window_seconds?: number;
        };
        Returns: boolean;
      };
      consume_registration_submit_attempt: {
        Args: {
          p_fingerprint: string;
          p_max_attempts?: number;
          p_window_seconds?: number;
        };
        Returns: boolean;
      };
      complete_admin_password_reset: {
        Args: {
          p_account_fingerprint: string;
          p_challenge_id: string;
          p_password_hash: string;
          p_reset_token_hash: string;
        };
        Returns: number;
      };
      consume_admin_recovery_rate_limit: {
        Args: {
          p_action: string;
          p_block_seconds: number;
          p_fingerprint: string;
          p_limit: number;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
      admin_delete_or_archive_coupon: {
        Args: { p_coupon_id: string };
        Returns: string;
      };
      calculate_coupon_discount: {
        Args: {
          p_discount_type: string;
          p_discount_value: number;
          p_maximum_discount: number | null;
          p_subtotal: number;
        };
        Returns: number;
      };
      claim_registration_notification_jobs: {
        Args: {
          p_job_id?: string | null;
          p_limit?: number;
          p_processing_token: string;
          p_registration_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["registration_notification_outbox"]["Row"][];
      };
      consume_demo_coupon_attempt: {
        Args: {
          p_fingerprint: string;
          p_max_attempts?: number;
          p_success: boolean;
          p_window_seconds?: number;
        };
        Returns: boolean;
      };
      clear_registration_coupon_reservation: {
        Args: { p_registration_id: string; p_subtotal: number; p_user_id: string };
        Returns: boolean;
      };
      confirm_complimentary_registration: {
        Args: { p_registration_id: string; p_user_id: string };
        Returns: boolean;
      };
      ensure_registration_notification_jobs: {
        Args: { p_registration_id: string };
        Returns: string[];
      };
      preview_registration_coupon: {
        Args: { p_code_hash: string; p_subtotal: number; p_user_id: string };
        Returns: {
          amount_due: number;
          code_hint: string;
          coupon_id: string;
          discount_amount: number;
          discount_type: string;
          discount_value: number;
          display_name: string;
        }[];
      };
      request_delegate_confirmation_resend: {
        Args: { p_delegate_id: string; p_fest_edition?: string; p_user_id: string };
        Returns: string;
      };
      reserve_registration_coupon: {
        Args: {
          p_code_hash: string;
          p_registration_id: string;
          p_subtotal: number;
          p_user_id: string;
        };
        Returns: {
          amount_due: number;
          code_hint: string;
          coupon_id: string;
          discount_amount: number;
          discount_type: string;
          discount_value: number;
          display_name: string;
          redemption_id: string;
        }[];
      };
      submit_sponsor_inquiry: {
        Args: {
          p_budget_range: string;
          p_consent: boolean;
          p_contact_name: string;
          p_fingerprint: string;
          p_interest: string;
          p_message: string;
          p_organisation: string;
          p_phone: string;
          p_submission_intent_id: string;
          p_work_email: string;
        };
        Returns: string;
      };
      submit_registration: {
        Args: {
          p_college: string;
          p_email: string;
          p_full_name: string;
          p_group_size?: number;
          p_notes?: string;
          p_phone: string;
          p_promo_code?: string;
          p_registration_type?: string;
        };
        Returns: string;
      };
      verify_admin_recovery_challenge: {
        Args: {
          p_account_fingerprint: string;
          p_challenge_id: string;
          p_otp_hash: string;
          p_reset_token_hash: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
