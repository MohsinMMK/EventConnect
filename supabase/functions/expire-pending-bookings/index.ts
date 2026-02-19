import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

interface ExpireResult {
  expired_count: number;
  score_updates: number;
  errors: string[];
}

Deno.serve(async (req: Request) => {
  // Verify cron secret if called from external source
  const cronSecret = req.headers.get("x-cron-secret");
  const expectedSecret = Deno.env.get("CRON_SECRET");
  
  if (expectedSecret && cronSecret !== expectedSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const result: ExpireResult = {
    expired_count: 0,
    score_updates: 0,
    errors: [],
  };

  try {
    // Use the database function for batch expiration
    const { data, error } = await supabase.rpc("expire_pending_bookings");

    if (error) {
      console.error("Error expiring bookings:", error);
      result.errors.push(error.message);
      
      return new Response(JSON.stringify({ 
        success: false, 
        error: error.message,
        result 
      }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const response = data as { success: boolean; expired_count: number; score_updates: number };
    
    result.expired_count = response.expired_count;
    result.score_updates = response.score_updates;

    // Log the cron execution
    await supabase.from("cron_execution_logs").insert({
      function_name: "expire-pending-bookings",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: "success",
    }).catch((err) => {
      // Non-critical error, just log it
      console.error("Failed to log cron execution:", err);
    });

    return new Response(JSON.stringify({ 
      success: true, 
      result 
    }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    result.errors.push(errorMessage);

    // Log the failed execution
    await supabase.from("cron_execution_logs").insert({
      function_name: "expire-pending-bookings",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: "error",
      error_message: errorMessage,
    }).catch(() => {
      // Silent fail for logging errors
    });

    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage,
      result 
    }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
