export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      bookings: {
        Row: {
          id: string;
          event_id: string;
          customer_id: string;
          vendor_id: string;
          service_type: string;
          status: string;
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
          service_type: string;
          status?: string;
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
          service_type?: string;
          status?: string;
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
      events: {
        Row: {
          id: string;
          customer_id: string;
          event_name: string;
          event_type: string;
          event_date: string;
          event_city: string;
          event_address: string;
          estimated_guests: number | null;
          additional_notes: Json;
          status: string;
          total_estimated_cost: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          event_name: string;
          event_type: string;
          event_date: string;
          event_city: string;
          event_address: string;
          estimated_guests?: number | null;
          additional_notes?: Json;
          status?: string;
          total_estimated_cost?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          customer_id?: string;
          event_name?: string;
          event_type?: string;
          event_date?: string;
          event_city?: string;
          event_address?: string;
          estimated_guests?: number | null;
          additional_notes?: Json;
          status?: string;
          total_estimated_cost?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      penalties: {
        Row: {
          id: string;
          vendor_id: string;
          booking_id: string;
          penalty_type: string;
          amount: number;
          amount_recovered: number;
          status: string;
          reason: string | null;
          created_at: string;
          recovered_at: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          booking_id: string;
          penalty_type: string;
          amount: number;
          amount_recovered?: number;
          status?: string;
          reason?: string | null;
          created_at?: string;
          recovered_at?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          booking_id?: string;
          penalty_type?: string;
          amount?: number;
          amount_recovered?: number;
          status?: string;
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
          status: string;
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
          status?: string;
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
          status?: string;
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
          status: string;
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
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string;
          customer_id?: string;
          original_amount?: number;
          refund_amount?: number;
          retained_amount?: number;
          refund_reason?: string | null;
          stripe_refund_id?: string | null;
          status?: string;
          created_at?: string;
        };
      };
      users: {
        Row: {
          id: string;
          email: string;
          phone: string | null;
          full_name: string | null;
          avatar_url: string | null;
          role: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          phone?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          phone?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      vendor_profiles: {
        Row: {
          id: string;
          user_id: string;
          business_name: string;
          business_type: string;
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
          business_type: string;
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
          business_type?: string;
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      decrement_reliability_score: {
        Args: {
          p_vendor_id: string;
          p_decrement: number;
        };
        Returns: void;
      };
    };
    Enums: {
      [_ in never]: never;
    };
  };
};
