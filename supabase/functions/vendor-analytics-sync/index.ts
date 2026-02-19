import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

interface AnalyticsResult {
  vendors_processed: number;
  snapshots_created: number;
  badges_awarded: number;
  errors: string[];
}

// Main handler - triggered by daily cron job
Deno.serve(async (req: Request) => {
  // Verify cron secret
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
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const result: AnalyticsResult = {
    vendors_processed: 0,
    snapshots_created: 0,
    badges_awarded: 0,
    errors: [],
  };

  try {
    // Get all active vendors
    const { data: vendors, error: vendorsError } = await supabase
      .from("vendor_profiles")
      .select("id")
      .eq("is_verified", true)
      .eq("is_suspended", false);

    if (vendorsError) {
      throw new Error(`Failed to fetch vendors: ${vendorsError.message}`);
    }

    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    for (const vendor of vendors || []) {
      try {
        await processVendorAnalytics(supabase, vendor.id, today, yesterday, result);
        await checkAndAwardBadges(supabase, vendor.id, result);
        result.vendors_processed++;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        result.errors.push(`Vendor ${vendor.id}: ${errorMessage}`);
      }
    }

    // Log the execution
    await supabase.from("cron_execution_logs").insert({
      function_name: "vendor-analytics-sync",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: result.errors.length > 0 ? "partial" : "success",
      error_message: result.errors.length > 0 ? result.errors.join("; ") : null,
    }).catch(() => {
      // Silent fail for logging errors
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

    await supabase.from("cron_execution_logs").insert({
      function_name: "vendor-analytics-sync",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: "error",
      error_message: errorMessage,
    }).catch(() => {
      // Silent fail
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

async function processVendorAnalytics(
  supabase: ReturnType<typeof createClient>,
  vendorId: string,
  today: string,
  yesterday: string,
  result: AnalyticsResult
): Promise<void> {
  // Check if snapshot already exists for today
  const { data: existing } = await supabase
    .from("vendor_analytics")
    .select("id")
    .eq("vendor_id", vendorId)
    .eq("date", yesterday)
    .maybeSingle();

  if (existing) {
    return; // Already processed
  }

  // Calculate yesterday's analytics
  const { data: analytics, error } = await supabase.rpc("calculate_vendor_analytics", {
    p_vendor_id: vendorId,
    p_start_date: yesterday,
    p_end_date: yesterday,
  });

  if (error) {
    throw new Error(`Analytics calculation failed: ${error.message}`);
  }

  if (!analytics || analytics.length === 0) {
    // Create empty snapshot if no activity
    const { error: insertError } = await supabase.from("vendor_analytics").insert({
      vendor_id: vendorId,
      date: yesterday,
      total_requests: 0,
      responses_count: 0,
      response_rate: 0,
      acceptances_count: 0,
      rejections_count: 0,
      acceptance_rate: 0,
      total_revenue: 0,
      new_reviews_count: 0,
    });

    if (insertError) {
      throw new Error(`Insert empty snapshot failed: ${insertError.message}`);
    }
  } else {
    const data = analytics[0];
    
    // Get ranking info
    const { data: rankingData } = await supabase.rpc("get_vendor_category_ranking", {
      p_vendor_id: vendorId,
    });

    const ranking = rankingData?.[0];

    // Insert analytics snapshot
    const { error: insertError } = await supabase.from("vendor_analytics").insert({
      vendor_id: vendorId,
      date: yesterday,
      total_requests: Number(data.total_requests) || 0,
      responses_count: Number(data.responses_count) || 0,
      response_rate: Number(data.response_rate) || 0,
      avg_response_time_minutes: data.avg_response_time_minutes ? Number(data.avg_response_time_minutes) : null,
      acceptances_count: Number(data.acceptances_count) || 0,
      rejections_count: Number(data.rejections_count) || 0,
      acceptance_rate: Number(data.acceptance_rate) || 0,
      total_revenue: Number(data.total_revenue) || 0,
      new_reviews_count: Number(data.new_reviews_count) || 0,
      avg_rating: data.avg_rating ? Number(data.avg_rating) : null,
      category_rank: ranking?.vendor_rank,
      overall_rank: ranking?.percentile ? Math.round(100 - Number(ranking.percentile)) : null,
      reliability_score: (await getVendorReliabilityScore(supabase, vendorId)),
    });

    if (insertError) {
      throw new Error(`Insert analytics snapshot failed: ${insertError.message}`);
    }
  }

  result.snapshots_created++;
}

async function getVendorReliabilityScore(
  supabase: ReturnType<typeof createClient>,
  vendorId: string
): Promise<number> {
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("reliability_score")
    .eq("id", vendorId)
    .single();

  if (error || !data) {
    return 5.0;
  }

  return Number(data.reliability_score);
}

async function checkAndAwardBadges(
  supabase: ReturnType<typeof createClient>,
  vendorId: string,
  result: AnalyticsResult
): Promise<void> {
  // Get vendor stats
  const { data: vendor, error: vendorError } = await supabase
    .from("vendor_profiles")
    .select(`
      reliability_score,
      bookings:bookings(id, status, responded_at, request_sent_at)
    `)
    .eq("id", vendorId)
    .single();

  if (vendorError || !vendor) {
    return;
  }

  const bookings = vendor.bookings as unknown as Array<{
    status: string;
    responded_at?: string;
    request_sent_at: string;
  }>;

  const completedBookings = bookings.filter(b => 
    b.status === "COMPLETED" || b.status === "PAID"
  ).length;

  // Get review stats
  const { data: reviewStats } = await supabase
    .from("reviews")
    .select("rating")
    .in("booking_id", bookings.map(b => (b as unknown as { id: string }).id).filter(Boolean));

  const reviews = reviewStats || [];
  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : 0;

  // Calculate average response time
  const responseTimes = bookings
    .filter(b => b.responded_at)
    .map(b => new Date(b.responded_at!).getTime() - new Date(b.request_sent_at).getTime());
  
  const avgResponseTimeHours = responseTimes.length > 0
    ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length) / (1000 * 60 * 60)
    : Infinity;

  // Check and award badges
  const badgesToCheck: Array<{ type: string; condition: boolean; metadata: object }> = [
    {
      type: "RISING_STAR",
      condition: completedBookings >= 5 && completedBookings < 20,
      metadata: { bookings_completed: completedBookings },
    },
    {
      type: "TOP_RATED",
      condition: avgRating >= 4.5 && reviews.length >= 10,
      metadata: { avg_rating: avgRating, review_count: reviews.length },
    },
    {
      type: "QUICK_RESPONDER",
      condition: avgResponseTimeHours < 2 && bookings.length >= 5,
      metadata: { avg_response_hours: avgResponseTimeHours },
    },
    {
      type: "SUPERHOST",
      condition: completedBookings >= 50 && avgRating >= 4.8 && Number(vendor.reliability_score) >= 4.5,
      metadata: { bookings_completed: completedBookings, avg_rating: avgRating },
    },
    {
      type: "RELIABLE",
      condition: Number(vendor.reliability_score) >= 4.5 && bookings.length >= 10,
      metadata: { reliability_score: vendor.reliability_score },
    },
  ];

  for (const badge of badgesToCheck) {
    if (badge.condition) {
      const { error: upsertError } = await supabase
        .from("vendor_badges")
        .upsert({
          vendor_id: vendorId,
          badge_type: badge.type,
          metadata: badge.metadata,
        }, {
          onConflict: "vendor_id,badge_type",
          ignoreDuplicates: true,
        });

      if (!upsertError) {
        result.badges_awarded++;
      }
    }
  }
}
