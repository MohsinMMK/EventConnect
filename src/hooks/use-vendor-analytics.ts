"use client";

import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getVendorAnalytics,
  getVendorBadges,
  getVendorRanking,
  getRankingFactors,
  getAnalyticsSummary,
  getCategoryAverages,
  type VendorAnalytics,
  type VendorBadge,
  type VendorRankingInfo,
  type RankingFactors,
  type PeriodAnalytics,
} from "@/services/vendor-analytics";

export function useVendorAnalytics(days: number = 30) {
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    
    return {
      start: start.toISOString().split("T")[0],
      end: end.toISOString().split("T")[0],
    };
  });

  const { data: analytics = [], isLoading: isLoadingAnalytics } = useQuery({
    queryKey: ["vendor-analytics", dateRange],
    queryFn: () => getVendorAnalytics(dateRange.start, dateRange.end),
  });

  const { data: badges = [], isLoading: isLoadingBadges } = useQuery({
    queryKey: ["vendor-badges"],
    queryFn: getVendorBadges,
  });

  const { data: ranking, isLoading: isLoadingRanking } = useQuery({
    queryKey: ["vendor-ranking"],
    queryFn: getVendorRanking,
  });

  const { data: rankingFactors, isLoading: isLoadingFactors } = useQuery({
    queryKey: ["vendor-ranking-factors"],
    queryFn: getRankingFactors,
  });

  const { data: summary, isLoading: isLoadingSummary } = useQuery({
    queryKey: ["vendor-analytics-summary", days],
    queryFn: () => getAnalyticsSummary(days),
  });

  const { data: categoryAverages, isLoading: isLoadingAverages } = useQuery({
    queryKey: ["vendor-category-averages"],
    queryFn: getCategoryAverages,
  });

  const updateDateRange = useCallback((start: string, end: string) => {
    setDateRange({ start, end });
  }, []);

  return {
    // Data
    analytics,
    badges,
    ranking,
    rankingFactors,
    summary,
    categoryAverages,
    
    // Date range
    dateRange,
    updateDateRange,
    
    // Loading states
    isLoading: {
      analytics: isLoadingAnalytics,
      badges: isLoadingBadges,
      ranking: isLoadingRanking,
      factors: isLoadingFactors,
      summary: isLoadingSummary,
      averages: isLoadingAverages,
    },
  };
}

// Hook for comparing vendor metrics to category averages
export function useCategoryComparison() {
  const { data: averages, isLoading } = useQuery({
    queryKey: ["vendor-category-averages"],
    queryFn: getCategoryAverages,
  });

  const { data: summary, isLoading: isLoadingSummary } = useQuery({
    queryKey: ["vendor-analytics-summary", 30],
    queryFn: () => getAnalyticsSummary(30),
  });

  const getComparison = useCallback(
    (metric: keyof PeriodAnalytics): { value: number; average: number; difference: number; percentDiff: number } | null => {
      if (!averages || !summary) return null;

      const value = summary[metric] as number;
      let average = 0;

      switch (metric) {
        case "responseRate":
          average = averages.avgResponseRate;
          break;
        case "acceptanceRate":
          average = averages.avgAcceptanceRate;
          break;
        case "avgBookingValue":
          // This would need to be calculated differently
          average = 0;
          break;
        default:
          return null;
      }

      const difference = value - average;
      const percentDiff = average > 0 ? (difference / average) * 100 : 0;

      return { value, average, difference, percentDiff };
    },
    [averages, summary]
  );

  return {
    averages,
    summary,
    getComparison,
    isLoading: isLoading || isLoadingSummary,
  };
}

// Hook for vendor badge display
export function useVendorBadges() {
  const { data: badges = [], isLoading } = useQuery({
    queryKey: ["vendor-badges"],
    queryFn: getVendorBadges,
  });

  const getBadgeDisplayInfo = useCallback((badgeType: string) => {
    const badgeInfo: Record<string, { label: string; description: string; color: string; icon: string }> = {
      RISING_STAR: {
        label: "Rising Star",
        description: "Completed 5+ bookings",
        color: "bg-yellow-500",
        icon: "Star",
      },
      TOP_RATED: {
        label: "Top Rated",
        description: "4.5+ rating with 10+ reviews",
        color: "bg-purple-500",
        icon: "Award",
      },
      QUICK_RESPONDER: {
        label: "Quick Responder",
        description: "Average response under 2 hours",
        color: "bg-green-500",
        icon: "Zap",
      },
      SUPERHOST: {
        label: "Superhost",
        description: "50+ completed bookings with 4.8+ rating",
        color: "bg-blue-500",
        icon: "Crown",
      },
      RELIABLE: {
        label: "Reliable",
        description: "4.5+ reliability score",
        color: "bg-emerald-500",
        icon: "Shield",
      },
      TOP_EARNER: {
        label: "Top Earner",
        description: "Top 10% revenue in category",
        color: "bg-amber-500",
        icon: "TrendingUp",
      },
      COMMUNITY_FAVORITE: {
        label: "Community Favorite",
        description: "Most booked in category",
        color: "bg-pink-500",
        icon: "Heart",
      },
    };

    return badgeInfo[badgeType] || null;
  }, []);

  return {
    badges,
    isLoading,
    getBadgeDisplayInfo,
  };
}
