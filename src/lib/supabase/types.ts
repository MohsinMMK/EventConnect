/**
 * Database types for EventConnect Supabase schema
 * Generated from migration: 20260217_init_eventconnect.sql
 * Updated for Phase 10: Growth Loop and Product Differentiators
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          phone: string | null;
          full_name: string | null;
          avatar_url: string | null;
          role: Database["public"]["Enums"]["user_role"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          phone?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          phone?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          created_at?: string;
          updated_at?: string;
        };
      };
      vendor_profiles: {
        Row: {
          id: string;
          user_id: string;
          business_name: string;
          business_type: Database["public"]["Enums"]["business_type"];
          description: string | null;
          service_areas: string[];
          pricing: Json;
          total_monthly_slots: number;
          used_monthly_slots: number;
          reliability_score: number;
          is_verified: boolean;
          is_suspended: boolean;
          stripe_connect_account_id: string | null;
          sla_agreement: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          business_name: string;
          business_type: Database["public"]["Enums"]["business_type"];
          description?: string | null;
          service_areas?: string[];
          pricing?: Json;
          total_monthly_slots?: number;
          used_monthly_slots?: number;
          reliability_score?: number;
          is_verified?: boolean;
          is_suspended?: boolean;
          stripe_connect_account_id?: string | null;
          sla_agreement?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          business_name?: string;
          business_type?: Database["public"]["Enums"]["business_type"];
          description?: string | null;
          service_areas?: string[];
          pricing?: Json;
          total_monthly_slots?: number;
          used_monthly_slots?: number;
          reliability_score?: number;
          is_verified?: boolean;
          is_suspended?: boolean;
          stripe_connect_account_id?: string | null;
          sla_agreement?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      vendor_blocked_dates: {
        Row: {
          id: string;
          vendor_id: string;
          blocked_date: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          blocked_date: string;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          blocked_date?: string;
          reason?: string | null;
          created_at?: string;
        };
      };
      events: {
        Row: {
          id: string;
          customer_id: string;
          event_name: string;
          event_type: Database["public"]["Enums"]["event_type"];
          event_date: string;
          event_city: string;
          event_address: string;
          estimated_guests: number | null;
          additional_notes: Json;
          status: Database["public"]["Enums"]["event_status"];
          total_estimated_cost: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          event_name: string;
          event_type: Database["public"]["Enums"]["event_type"];
          event_date: string;
          event_city: string;
          event_address: string;
          estimated_guests?: number | null;
          additional_notes?: Json;
          status?: Database["public"]["Enums"]["event_status"];
          total_estimated_cost?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          event_name?: string;
          event_type?: Database["public"]["Enums"]["event_type"];
          event_date?: string;
          event_city?: string;
          event_address?: string;
          estimated_guests?: number | null;
          additional_notes?: Json;
          status?: Database["public"]["Enums"]["event_status"];
          total_estimated_cost?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      bookings: {
        Row: {
          id: string;
          event_id: string;
          customer_id: string;
          vendor_id: string;
          service_type: Database["public"]["Enums"]["business_type"];
          status: Database["public"]["Enums"]["booking_status"];
          quoted_price: number;
          final_price: number | null;
          platform_fee_amount: number | null;
          vendor_payout_amount: number | null;
          request_sent_at: string;
          expires_at: string;
          responded_at: string | null;
          paid_at: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          stripe_payment_intent_id: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          customer_id: string;
          vendor_id: string;
          service_type: Database["public"]["Enums"]["business_type"];
          status?: Database["public"]["Enums"]["booking_status"];
          quoted_price: number;
          final_price?: number | null;
          platform_fee_amount?: number | null;
          vendor_payout_amount?: number | null;
          request_sent_at?: string;
          expires_at: string;
          responded_at?: string | null;
          paid_at?: string | null;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          stripe_payment_intent_id?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          customer_id?: string;
          vendor_id?: string;
          service_type?: Database["public"]["Enums"]["business_type"];
          status?: Database["public"]["Enums"]["booking_status"];
          quoted_price?: number;
          final_price?: number | null;
          platform_fee_amount?: number | null;
          vendor_payout_amount?: number | null;
          request_sent_at?: string;
          expires_at?: string;
          responded_at?: string | null;
          paid_at?: string | null;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          stripe_payment_intent_id?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      penalties: {
        Row: {
          id: string;
          vendor_id: string;
          booking_id: string;
          penalty_type: Database["public"]["Enums"]["penalty_type"];
          amount: number;
          amount_recovered: number;
          status: Database["public"]["Enums"]["penalty_status"];
          reason: string | null;
          created_at: string;
          recovered_at: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          booking_id: string;
          penalty_type: Database["public"]["Enums"]["penalty_type"];
          amount: number;
          amount_recovered?: number;
          status?: Database["public"]["Enums"]["penalty_status"];
          reason?: string | null;
          created_at?: string;
          recovered_at?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          booking_id?: string;
          penalty_type?: Database["public"]["Enums"]["penalty_type"];
          amount?: number;
          amount_recovered?: number;
          status?: Database["public"]["Enums"]["penalty_status"];
          reason?: string | null;
          created_at?: string;
          recovered_at?: string | null;
        };
      };
      payouts: {
        Row: {
          id: string;
          vendor_id: string;
          booking_id: string;
          gross_amount: number;
          platform_fee: number;
          penalty_deduction: number;
          net_payout: number;
          stripe_transfer_id: string | null;
          status: Database["public"]["Enums"]["payout_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          booking_id: string;
          gross_amount: number;
          platform_fee: number;
          penalty_deduction?: number;
          net_payout: number;
          stripe_transfer_id?: string | null;
          status?: Database["public"]["Enums"]["payout_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          booking_id?: string;
          gross_amount?: number;
          platform_fee?: number;
          penalty_deduction?: number;
          net_payout?: number;
          stripe_transfer_id?: string | null;
          status?: Database["public"]["Enums"]["payout_status"];
          created_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          booking_id: string;
          sender_id: string;
          content: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          sender_id: string;
          content: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          sender_id?: string;
          content?: string;
          is_read?: boolean;
          created_at?: string;
        };
      };
      reviews: {
        Row: {
          id: string;
          booking_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment: string | null;
          is_revealed: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment?: string | null;
          is_revealed?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          reviewer_id?: string;
          reviewee_id?: string;
          rating?: number;
          comment?: string | null;
          is_revealed?: boolean;
          created_at?: string;
        };
      };
      refunds: {
        Row: {
          id: string;
          booking_id: string;
          customer_id: string;
          original_amount: number;
          refund_amount: number;
          retained_amount: number;
          refund_reason: string | null;
          stripe_refund_id: string | null;
          status: Database["public"]["Enums"]["refund_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          booking_id: string;
          customer_id: string;
          original_amount: number;
          refund_amount: number;
          retained_amount: number;
          refund_reason?: string | null;
          stripe_refund_id?: string | null;
          status?: Database["public"]["Enums"]["refund_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          customer_id?: number;
          original_amount?: number;
          refund_amount?: number;
          retained_amount?: number;
          refund_reason?: string | null;
          stripe_refund_id?: string | null;
          status?: Database["public"]["Enums"]["refund_status"];
          created_at?: string;
        };
      };
      // Phase 10: Push Notification System
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_info: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_info?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          device_info?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      notification_preferences: {
        Row: {
          id: string;
          user_id: string;
          notification_type: Database["public"]["Enums"]["notification_type"];
          push_enabled: boolean;
          email_enabled: boolean;
          in_app_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          notification_type: Database["public"]["Enums"]["notification_type"];
          push_enabled?: boolean;
          email_enabled?: boolean;
          in_app_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          notification_type?: Database["public"]["Enums"]["notification_type"];
          push_enabled?: boolean;
          email_enabled?: boolean;
          in_app_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          notification_type: Database["public"]["Enums"]["notification_type"];
          title: string;
          body: string;
          data: Json;
          channels: Database["public"]["Enums"]["notification_channel"][];
          delivered_at: string | null;
          read_at: string | null;
          clicked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          notification_type: Database["public"]["Enums"]["notification_type"];
          title: string;
          body: string;
          data?: Json;
          channels?: Database["public"]["Enums"]["notification_channel"][];
          delivered_at?: string | null;
          read_at?: string | null;
          clicked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          notification_type?: Database["public"]["Enums"]["notification_type"];
          title?: string;
          body?: string;
          data?: Json;
          channels?: Database["public"]["Enums"]["notification_channel"][];
          delivered_at?: string | null;
          read_at?: string | null;
          clicked_at?: string | null;
          created_at?: string;
        };
      };
      // Phase 10: Vendor Analytics
      vendor_analytics: {
        Row: {
          id: string;
          vendor_id: string;
          date: string;
          total_requests: number;
          responses_count: number;
          response_rate: number;
          avg_response_time_minutes: number | null;
          acceptances_count: number;
          rejections_count: number;
          acceptance_rate: number;
          total_revenue: number;
          total_payouts: number;
          platform_fees_paid: number;
          new_reviews_count: number;
          avg_rating: number | null;
          category_rank: number | null;
          overall_rank: number | null;
          reliability_score: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          date: string;
          total_requests?: number;
          responses_count?: number;
          response_rate?: number;
          avg_response_time_minutes?: number | null;
          acceptances_count?: number;
          rejections_count?: number;
          acceptance_rate?: number;
          total_revenue?: number;
          total_payouts?: number;
          platform_fees_paid?: number;
          new_reviews_count?: number;
          avg_rating?: number | null;
          category_rank?: number | null;
          overall_rank?: number | null;
          reliability_score?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          date?: string;
          total_requests?: number;
          responses_count?: number;
          response_rate?: number;
          avg_response_time_minutes?: number | null;
          acceptances_count?: number;
          rejections_count?: number;
          acceptance_rate?: number;
          total_revenue?: number;
          total_payouts?: number;
          platform_fees_paid?: number;
          new_reviews_count?: number;
          avg_rating?: number | null;
          category_rank?: number | null;
          overall_rank?: number | null;
          reliability_score?: number;
          created_at?: string;
        };
      };
      vendor_badges: {
        Row: {
          id: string;
          vendor_id: string;
          badge_type: Database["public"]["Enums"]["badge_type"];
          earned_at: string;
          metadata: Json;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          badge_type: Database["public"]["Enums"]["badge_type"];
          earned_at?: string;
          metadata?: Json;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          badge_type?: Database["public"]["Enums"]["badge_type"];
          earned_at?: string;
          metadata?: Json;
        };
      };
      // Phase 10: Event Templates
      event_templates: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          event_type: Database["public"]["Enums"]["event_type"];
          is_system_template: boolean;
          created_by: string | null;
          suggested_services: Database["public"]["Enums"]["business_type"][];
          suggested_guest_range: Json;
          timeline_checklist: Json[];
          budget_estimate: Json;
          usage_count: number;
          avg_rating: number | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          event_type: Database["public"]["Enums"]["event_type"];
          is_system_template?: boolean;
          created_by?: string | null;
          suggested_services?: Database["public"]["Enums"]["business_type"][];
          suggested_guest_range?: Json;
          timeline_checklist?: Json[];
          budget_estimate?: Json;
          usage_count?: number;
          avg_rating?: number | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          event_type?: Database["public"]["Enums"]["event_type"];
          is_system_template?: boolean;
          created_by?: string | null;
          suggested_services?: Database["public"]["Enums"]["business_type"][];
          suggested_guest_range?: Json;
          timeline_checklist?: Json[];
          budget_estimate?: Json;
          usage_count?: number;
          avg_rating?: number | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      user_saved_templates: {
        Row: {
          id: string;
          user_id: string;
          template_id: string | null;
          custom_name: string;
          custom_data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          template_id?: string | null;
          custom_name: string;
          custom_data?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          template_id?: string | null;
          custom_name?: string;
          custom_data?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      // Phase 10: Referral Program
      referral_codes: {
        Row: {
          id: string;
          code: string;
          user_id: string;
          user_role: Database["public"]["Enums"]["user_role"];
          referrer_reward_amount: number;
          referee_reward_amount: number;
          total_uses: number;
          max_uses: number | null;
          expires_at: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          user_id: string;
          user_role: Database["public"]["Enums"]["user_role"];
          referrer_reward_amount?: number;
          referee_reward_amount?: number;
          total_uses?: number;
          max_uses?: number | null;
          expires_at?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          user_id?: string;
          user_role?: Database["public"]["Enums"]["user_role"];
          referrer_reward_amount?: number;
          referee_reward_amount?: number;
          total_uses?: number;
          max_uses?: number | null;
          expires_at?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
      };
      referral_conversions: {
        Row: {
          id: string;
          referral_code_id: string;
          referrer_id: string;
          referee_id: string;
          converted_at: string;
          conversion_type: string;
          reward_status: string;
          reward_amount: number | null;
          paid_at: string | null;
        };
        Insert: {
          id?: string;
          referral_code_id: string;
          referrer_id: string;
          referee_id: string;
          converted_at?: string;
          conversion_type: string;
          reward_status?: string;
          reward_amount?: number | null;
          paid_at?: string | null;
        };
        Update: {
          id?: string;
          referral_code_id?: string;
          referrer_id?: string;
          referee_id?: string;
          converted_at?: string;
          conversion_type?: string;
          reward_status?: string;
          reward_amount?: number | null;
          paid_at?: string | null;
        };
      };
      // Phase 10: A/B Testing
      experiments: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          variants: Json;
          target_segment: Json;
          status: string;
          started_at: string | null;
          ended_at: string | null;
          primary_metric: string;
          secondary_metrics: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          variants?: Json;
          target_segment?: Json;
          status?: string;
          started_at?: string | null;
          ended_at?: string | null;
          primary_metric: string;
          secondary_metrics?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          variants?: Json;
          target_segment?: Json;
          status?: string;
          started_at?: string | null;
          ended_at?: string | null;
          primary_metric?: string;
          secondary_metrics?: string[];
          created_at?: string;
          updated_at?: string;
        };
      };
      user_experiment_assignments: {
        Row: {
          id: string;
          user_id: string;
          experiment_id: string;
          variant_id: string;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          experiment_id: string;
          variant_id: string;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          experiment_id?: string;
          variant_id?: string;
          assigned_at?: string;
        };
      };
      experiment_events: {
        Row: {
          id: string;
          experiment_id: string;
          user_id: string;
          variant_id: string;
          event_type: string;
          event_data: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          experiment_id: string;
          user_id: string;
          variant_id: string;
          event_type: string;
          event_data?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          experiment_id?: string;
          user_id?: string;
          variant_id?: string;
          event_type?: string;
          event_data?: Json;
          created_at?: string;
        };
      };
      // Phase 10: Reminder Orchestration
      scheduled_reminders: {
        Row: {
          id: string;
          reminder_type: string;
          user_id: string;
          booking_id: string | null;
          event_id: string | null;
          scheduled_for: string;
          sent_at: string | null;
          cancelled_at: string | null;
          notification_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          reminder_type: string;
          user_id: string;
          booking_id?: string | null;
          event_id?: string | null;
          scheduled_for: string;
          sent_at?: string | null;
          cancelled_at?: string | null;
          notification_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          reminder_type?: string;
          user_id?: string;
          booking_id?: string | null;
          event_id?: string | null;
          scheduled_for?: string;
          sent_at?: string | null;
          cancelled_at?: string | null;
          notification_id?: string | null;
          created_at?: string;
        };
      };
      // Existing cron logs table
      cron_execution_logs: {
        Row: {
          id: string;
          function_name: string;
          executed_at: string;
          result: Json;
          status: string;
          error_message: string | null;
        };
        Insert: {
          id?: string;
          function_name: string;
          executed_at?: string;
          result?: Json;
          status?: string;
          error_message?: string | null;
        };
        Update: {
          id?: string;
          function_name?: string;
          executed_at?: string;
          result?: Json;
          status?: string;
          error_message?: string | null;
        };
      };
    };
    Enums: {
      user_role: "CUSTOMER" | "VENDOR" | "ADMIN";
      business_type: "VENUE" | "CATERING" | "DECOR" | "PHOTOGRAPHY" | "DJ" | "OTHER";
      event_type: "WEDDING" | "CORPORATE" | "BIRTHDAY" | "OTHER";
      event_status: "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
      booking_status:
        | "PENDING"
        | "ACCEPTED"
        | "REJECTED"
        | "EXPIRED_12H"
        | "PAID"
        | "VENDOR_CANCELLED"
        | "CUSTOMER_CANCELLED"
        | "COMPLETED"
        | "DISPUTED";
      penalty_type: "CANCELLATION" | "NO_SHOW" | "SLA_BREACH";
      penalty_status: "OUTSTANDING" | "PARTIALLY_RECOVERED" | "RECOVERED" | "WAIVED";
      payout_status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
      refund_status: "PENDING" | "PROCESSED" | "FAILED";
      // Phase 10 Enums
      notification_type:
        | "NEW_BOOKING_REQUEST"
        | "BOOKING_EXPIRY_WARNING"
        | "PAYMENT_RECEIVED"
        | "VENDOR_ACCEPTED"
        | "VENDOR_REJECTED"
        | "PAYMENT_REMINDER"
        | "EVENT_REMINDER"
        | "REVIEW_REQUEST"
        | "DISPUTE_RAISED"
        | "HIGH_VALUE_BOOKING"
        | "SYSTEM_ANNOUNCEMENT";
      notification_channel: "PUSH" | "EMAIL" | "IN_APP";
      badge_type:
        | "RISING_STAR"
        | "TOP_RATED"
        | "QUICK_RESPONDER"
        | "SUPERHOST"
        | "RELIABLE"
        | "TOP_EARNER"
        | "COMMUNITY_FAVORITE";
    };
    Functions: {
      decrement_reliability_score: {
        Args: {
          p_vendor_id: string;
          p_decrement: number;
        };
        Returns: void;
      };
      // Phase 10 Functions
      calculate_vendor_analytics: {
        Args: {
          p_vendor_id: string;
          p_start_date: string;
          p_end_date: string;
        };
        Returns: Array<{
          date: string;
          total_requests: number;
          responses_count: number;
          response_rate: number;
          avg_response_time_minutes: number;
          acceptances_count: number;
          rejections_count: number;
          acceptance_rate: number;
          total_revenue: number;
          new_reviews_count: number;
          avg_rating: number;
        }>;
      };
      get_vendor_category_ranking: {
        Args: {
          p_vendor_id: string;
        };
        Returns: Array<{
          category: string;
          vendor_rank: number;
          total_vendors: number;
          percentile: number;
        }>;
      };
      increment: {
        Args: {
          table_name: string;
          column_name: string;
          row_id: string;
          increment_by: number;
        };
        Returns: void;
      };
    };
  };
}
