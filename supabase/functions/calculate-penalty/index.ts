import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

interface PenaltyRequest {
  booking_id: string;
  vendor_id: string;
  penalty_rate?: number;
}

interface PenaltyResponse {
  success: boolean;
  penalty_id?: string;
  penalty_amount?: number;
  penalty_rate?: number;
  error?: string;
}

Deno.serve(async (req: Request) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Only accept POST requests
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body: PenaltyRequest = await req.json();
    const { booking_id, vendor_id, penalty_rate } = body;

    if (!booking_id || !vendor_id) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Missing required fields: booking_id, vendor_id" 
      }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Get the default penalty rate from env or use 15%
    const defaultRate = Number(Deno.env.get("VENDOR_CANCELLATION_PENALTY_PERCENT") ?? 15) / 100;
    const rate = penalty_rate ?? defaultRate;

    // Call the database function to calculate and record penalty
    const { data, error } = await supabase.rpc("calculate_vendor_penalty", {
      p_booking_id: booking_id,
      p_vendor_id: vendor_id,
      p_penalty_rate: rate,
    });

    if (error) {
      console.error("Error calculating penalty:", error);
      const response: PenaltyResponse = { 
        success: false, 
        error: error.message 
      };
      return new Response(JSON.stringify(response), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const result = data as { 
      success: boolean; 
      penalty_id?: string; 
      penalty_amount?: number;
      error?: string;
    };

    if (!result.success) {
      const response: PenaltyResponse = { 
        success: false, 
        error: result.error ?? "Unknown error" 
      };
      return new Response(JSON.stringify(response), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const response: PenaltyResponse = {
      success: true,
      penalty_id: result.penalty_id,
      penalty_amount: result.penalty_amount,
      penalty_rate: rate,
    };

    return new Response(JSON.stringify(response), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    const response: PenaltyResponse = { success: false, error: errorMessage };
    
    return new Response(JSON.stringify(response), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
