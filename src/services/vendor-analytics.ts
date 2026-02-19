"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type BadgeType = Database["public"]["Enums"]["badge_type"];

export interface VendorAnalytics {
  date: string;
  totalRequests: number;
  responsesCount: number;
  responseRate: number;
  avgResponseTimeMinutes: number | null;
  acceptancesCount: number;
  rejectionsCount: number;
  acceptanceRate: number;
  totalRevenue: number;
  totalPayouts: number;
  platformFeesPaid: number;
  newReviewsCount: number;
  avgRating: number | null;
  categoryRank: number | null;
  overallRank: number | null;
  reliabilityScore: number;
}

export interface VendorBadge {
  type: BadgeType;
  earnedAt: string;
  metadata: Record<string, unknown>;
}

export interface VendorRankingInfo {
  category: string;
  vendorRank: number;
  totalVendors: number;
  percentile: number;
}

export interface RankingFactors {
  reliabilityScore: number;
  reliabilityImpact: string;
  responseTime: number | null;
  responseTimeImpact: string;
  avgRating: number | null;
  ratingImpact: string;
  completionRate: number;
  completionImpact: string;
  overallTips: string[];
}

export interface PeriodAnalytics {
  totalRequests: number;
  totalResponses: number;
  responseRate: number;
  avgResponseTimeMinutes: number | null;
  totalAcceptances: number;
  acceptanceRate: number;
  totalRevenue: number;
  totalBookings: number;
  avgBookingValue: number;
}

// Get vendor analytics for a date range
export async function getVendorAnalytics(
  startDate: string,
  endDate: string
): Promise<VendorAnalytics[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  // Get vendor ID from user ID
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!vendor) {
    return [];
  }

  const { data, error } = await supabase
    .from("vendor_analytics")
    .select("*")
    .eq("vendor_id", vendor.id)
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true });

  if (error || !data) {
    console.error("Error fetching vendor analytics:", error);
    return [];
  }

  return data.map(row => ({
    date: row.date,
    totalRequests: row.total_requests,
    responsesCount: row.responses_count,
    responseRate: Number(row.response_rate),
    avgResponseTimeMinutes: row.avg_response_time_minutes,
    acceptancesCount: row.acceptances_count,
    rejectionsCount: row.rejections_count,
    acceptanceRate: Number(row.acceptance_rate),
    totalRevenue: Number(row.total_revenue),
    totalPayouts: Number(row.total_payouts),
    platformFeesPaid: Number(row.platform_fees_paid),
    newReviewsCount: row.new_reviews_count,
    avgRating: row.avg_rating ? Number(row.avg_rating) : null,
    categoryRank: row.category_rank,
    overallRank: row.overall_rank,
    reliabilityScore: Number(row.reliability_score),
  }));
}

// Get vendor badges
export async function getVendorBadges(): Promise<VendorBadge[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  // Get vendor ID from user ID
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!vendor) {
    return [];
  }

  const { data, error } = await supabase
    .from("vendor_badges")
    .select("badge_type, earned_at, metadata")
    .eq("vendor_id", vendor.id)
    .order("earned_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map(row => ({
    type: row.badge_type as BadgeType,
    earnedAt: row.earned_at,
    metadata: row.metadata as Record<string, unknown>,
  }));
}

// Get vendor ranking information
export async function getVendorRanking(): Promise<VendorRankingInfo | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  // Get vendor ID
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!vendor) {
    return null;
  }

  const { data, error } = await supabase.rpc("get_vendor_category_ranking", {
    p_vendor_id: vendor.id,
  });

  if (error || !data || data.length === 0) {
    return null;
  }

  const ranking = data[0];
  return {
    category: ranking.category,
    vendorRank: Number(ranking.vendor_rank),
    totalVendors: Number(ranking.total_vendors),
    percentile: Number(ranking.percentile),
  };
}

// Get detailed ranking factors and tips
export async function getRankingFactors(): Promise<RankingFactors | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  // Get vendor profile and stats
  const { data: vendor, error: vendorError } = await supabase
    .from("vendor_profiles")
    .select(`
      reliability_score,
      business_type,
      bookings:bookings(id, status, responded_at, request_sent_at, paid_at)
    `)
    .eq("user_id", user.id)
    .single();

  if (vendorError || !vendor) {
    return null;
  }

  const bookings = vendor.bookings as unknown as Array<{
    status: string;
    responded_at?: string;
    request_sent_at: string;
    paid_at?: string;
  }>;

  // Calculate response time
  const responseTimes = bookings
    .filter(b => b.responded_at)
    .map(b => new Date(b.responded_at!).getTime() - new Date(b.request_sent_at).getTime());
  
  const avgResponseTimeMinutes = responseTimes.length > 0
    ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length / (60 * 1000))
    : null;

  // Get review stats
  const { data: reviewData } = await supabase
    .from("reviews")
    .select("rating")
    .in("booking_id", bookings.map(b => (b as unknown as { id: string }).id).filter(Boolean));

  const reviews = reviewData || [];
  const avgRating = reviews.length > 0
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  // Calculate completion rate
  const completedBookings = bookings.filter(b => 
    b.status === "COMPLETED" || b.status === "PAID"
  ).length;
  const totalConfirmed = bookings.filter(b => 
    ["ACCEPTED", "PAID", "COMPLETED"].includes(b.status)
  ).length;
  const completionRate = totalConfirmed > 0
    ? completedBookings / totalConfirmed
    : 0;

  // Generate impact assessments and tips
  const reliabilityScore = Number(vendor.reliability_score);
  const tips: string[] = [];

  // Reliability impact
  let reliabilityImpact = "Good";
  if (reliabilityScore >= 4.5) {
    reliabilityImpact = "Excellent - boosts your ranking significantly";
  } else if (reliabilityScore >= 3.5) {
    reliabilityImpact = "Good - maintains your current position";
    tips.push("Maintain high reliability by responding to all requests promptly");
  } else {
    reliabilityImpact = "Needs improvement - may lower your ranking";
    tips.push("Focus on accepting and completing bookings to improve your reliability score");
  }

  // Response time impact
  let responseTimeImpact = "Average";
  if (avgResponseTimeMinutes === null) {
    responseTimeImpact = "No data - start responding to requests";
    tips.push("Quick responses improve your visibility in search results");
  } else if (avgResponseTimeMinutes < 60) {
    responseTimeImpact = "Excellent - under 1 hour average";
  } else if (avgResponseTimeMinutes < 180) {
    responseTimeImpact = "Good - under 3 hours average";
  } else {
    responseTimeImpact = "Slow - over 3 hours average";
    tips.push("Try to respond within 2 hours to improve your ranking");
  }

  // Rating impact
  let ratingImpact = "No reviews yet";
  if (avgRating !== null) {
    if (avgRating >= 4.5) {
      ratingImpact = "Excellent - 4.5+ stars boost visibility";
    } else if (avgRating >= 4.0) {
      ratingImpact = "Good - 4.0+ stars";
      tips.push("Encourage happy customers to leave reviews");
    } else {
      ratingImpact = "Needs improvement - work on customer satisfaction";
      tips.push("Focus on delivering exceptional service to improve ratings");
    }
  } else {
    tips.push("Complete bookings and ask customers for reviews to build credibility");
  }

  // Completion impact
  let completionImpact = "No confirmed bookings";
  if (totalConfirmed > 0) {
    if (completionRate >= 0.9) {
      completionImpact = "Excellent - 90%+ completion rate";
    } else if (completionRate >= 0.7) {
      completionImpact = "Good - 70%+ completion rate";
    } else {
      completionImpact = "Concerning - under 70% completion rate";
      tips.push("Avoid cancellations after accepting bookings to maintain trust");
    }
  }

  // General tips
  if (tips.length === 0) {
    tips.push("Keep up the great work!");
    tips.push("Consider expanding your service areas to reach more customers");
  }

  return {
    reliabilityScore,
    reliabilityImpact,
    responseTime: avgResponseTimeMinutes,
    responseTimeImpact,
    avgRating,
    ratingImpact,
    completionRate,
    completionImpact,
    overallTips: tips,
  };
}

// Get analytics summary for a period
export async function getAnalyticsSummary(
  days: number = 30
): Promise<PeriodAnalytics> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return {
      totalRequests: 0,
      totalResponses: 0,
      responseRate: 0,
      avgResponseTimeMinutes: null,
      totalAcceptances: 0,
      acceptanceRate: 0,
      totalRevenue: 0,
      totalBookings: 0,
      avgBookingValue: 0,
    };
  }

  // Get vendor ID
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!vendor) {
    return {
      totalRequests: 0,
      totalResponses: 0,
      responseRate: 0,
      avgResponseTimeMinutes: null,
      totalAcceptances: 0,
      acceptanceRate: 0,
      totalRevenue: 0,
      totalBookings: 0,
      avgBookingValue: 0,
    };
  }

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("vendor_analytics")
    .select("*")
    .eq("vendor_id", vendor.id)
    .gte("date", startDate)
    .lte("date", endDate);

  if (error || !data || data.length === 0) {
    return {
      totalRequests: 0,
      totalResponses: 0,
      responseRate: 0,
      avgResponseTimeMinutes: null,
      totalAcceptances: 0,
      acceptanceRate: 0,
      totalRevenue: 0,
      totalBookings: 0,
      avgBookingValue: 0,
    };
  }

  // Aggregate the data
  const totals = data.reduce(
    (acc, row) => ({
      totalRequests: acc.totalRequests + row.total_requests,
      totalResponses: acc.totalResponses + row.responses_count,
      totalAcceptances: acc.totalAcceptances + row.acceptances_count,
      totalRevenue: acc.totalRevenue + Number(row.total_revenue),
      totalResponseTime: acc.totalResponseTime + (row.avg_response_time_minutes || 0),
      responseTimeCount: acc.responseTimeCount + (row.avg_response_time_minutes ? 1 : 0),
    }),
    {
      totalRequests: 0,
      totalResponses: 0,
      totalAcceptances: 0,
      totalRevenue: 0,
      totalResponseTime: 0,
      responseTimeCount: 0,
    }
  );

  const responseRate = totals.totalRequests > 0
    ? (totals.totalResponses / totals.totalRequests) * 100
    : 0;

  const acceptanceRate = totals.totalResponses > 0
    ? (totals.totalAcceptances / totals.totalResponses) * 100
    : 0;

  const avgResponseTimeMinutes = totals.responseTimeCount > 0
    ? Math.round(totals.totalResponseTime / totals.responseTimeCount)
    : null;

  return {
    totalRequests: totals.totalRequests,
    totalResponses: totals.totalResponses,
    responseRate,
    avgResponseTimeMinutes,
    totalAcceptances: totals.totalAcceptances,
    acceptanceRate,
    totalRevenue: totals.totalRevenue,
    totalBookings: totals.totalAcceptances,
    avgBookingValue: totals.totalAcceptances > 0
      ? Math.round(totals.totalRevenue / totals.totalAcceptances)
      : 0,
  };
}

// Get category averages for comparison
export async function getCategoryAverages(): Promise<{
  avgResponseRate: number;
  avgAcceptanceRate: number;
  avgRating: number;
} | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  // Get vendor's category
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_type")
    .eq("user_id", user.id)
    .single();

  if (!vendor) {
    return null;
  }

  // Get all vendors in the same category with recent analytics
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  
  const { data: categoryVendors, error: vendorsError } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("business_type", vendor.business_type)
    .eq("is_verified", true)
    .eq("is_suspended", false);

  if (vendorsError || !categoryVendors || categoryVendors.length === 0) {
    return null;
  }

  const vendorIds = categoryVendors.map(v => v.id);

  const { data: analytics, error } = await supabase
    .from("vendor_analytics")
    .select("response_rate, acceptance_rate, avg_rating")
    .in("vendor_id", vendorIds)
    .gte("date", thirtyDaysAgo);

  if (error || !analytics || analytics.length === 0) {
    return null;
  }

  const validRatings = analytics.filter(a => a.avg_rating !== null);

  return {
    avgResponseRate: analytics.reduce((sum, a) => sum + Number(a.response_rate), 0) / analytics.length,
    avgAcceptanceRate: analytics.reduce((sum, a) => sum + Number(a.acceptance_rate), 0) / analytics.length,
    avgRating: validRatings.length > 0
      ? validRatings.reduce((sum, a) => sum + Number(a.avg_rating), 0) / validRatings.length
      : 0,
  };
}
