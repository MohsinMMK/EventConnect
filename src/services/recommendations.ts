"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ServiceType } from "@/types/domain";

export interface VendorRecommendation {
  vendorId: string;
  businessName: string;
  businessType: ServiceType;
  description: string;
  pricingMin: number;
  pricingMax: number;
  reliabilityScore: number;
  avgRating: number | null;
  reviewCount: number;
  matchScore: number;
  matchReasons: string[];
  isAvailable: boolean;
}

export interface CustomerAlsoBooked {
  serviceType: ServiceType;
  vendorId: string;
  businessName: string;
  bookingCount: number;
}

export interface PersonalizedRanking {
  vendorId: string;
  businessName: string;
  businessType: ServiceType;
  baseScore: number;
  personalizationBoost: number;
  finalScore: number;
  reasons: string[];
}

// Get personalized vendor recommendations
export async function getPersonalizedRecommendations(
  eventType: string,
  eventDate: string,
  city: string,
  budget?: number,
  guestCount?: number,
  serviceTypes?: ServiceType[]
): Promise<Record<ServiceType, VendorRecommendation[]>> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  const userId = user?.id;

  // Get user's past bookings for personalization
  let pastBookings: Array<{ vendor_id: string; service_type: string; status: string }> = [];
  
  if (userId) {
    const { data: bookings } = await supabase
      .from("bookings")
      .select("vendor_id, service_type, status")
      .eq("customer_id", userId)
      .in("status", ["PAID", "COMPLETED"]);
    
    pastBookings = bookings || [];
  }

  // Get preferred vendor IDs from past bookings
  const preferredVendorIds = pastBookings
    .filter(b => b.status === "COMPLETED")
    .map(b => b.vendor_id);

  // Determine which service types to query
  const typesToQuery = serviceTypes || ["VENUE", "CATERING", "DECOR", "PHOTOGRAPHY", "DJ"];
  
  const results: Partial<Record<ServiceType, VendorRecommendation[]>> = {};

  for (const serviceType of typesToQuery) {
    // Get vendors
    let query = supabase
      .from("vendor_profiles")
      .select(`
        id,
        business_name,
        business_type,
        description,
        pricing,
        reliability_score,
        service_areas,
        blocked_dates:vendor_blocked_dates(blocked_date)
      `)
      .eq("business_type", serviceType)
      .eq("is_verified", true)
      .eq("is_suspended", false);

    if (city) {
      query = query.contains("service_areas", [city]);
    }

    const { data: vendors, error } = await query.limit(20);

    if (error || !vendors) {
      results[serviceType] = [];
      continue;
    }

    // Get reviews for these vendors
    const vendorIds = vendors.map(v => v.id);
    const { data: reviews } = await supabase
      .from("reviews")
      .select("reviewee_id, rating")
      .in("reviewee_id", vendorIds);

    // Calculate ratings
    const ratingsMap = new Map<string, number>();
    const reviewCountsMap = new Map<string, number>();
    
    for (const review of reviews || []) {
      const current = ratingsMap.get(review.reviewee_id) || 0;
      const count = reviewCountsMap.get(review.reviewee_id) || 0;
      ratingsMap.set(review.reviewee_id, current + review.rating);
      reviewCountsMap.set(review.reviewee_id, count + 1);
    }

    // Calculate recommendations
    const recommendations: VendorRecommendation[] = vendors.map(vendor => {
      const pricing = vendor.pricing as { min?: number; max?: number } || {};
      const reviewCount = reviewCountsMap.get(vendor.id) || 0;
      const avgRating = reviewCount > 0 
        ? (ratingsMap.get(vendor.id) || 0) / reviewCount 
        : null;

      // Check availability
      const blockedDates = (vendor.blocked_dates as unknown as Array<{ blocked_date: string }>) || [];
      const isAvailable = !blockedDates.some(bd => bd.blocked_date === eventDate);

      // Calculate match score (0-100)
      let matchScore = 0;
      const matchReasons: string[] = [];

      // Base reliability (20%)
      matchScore += Number(vendor.reliability_score) * 4;

      // Rating (20%)
      if (avgRating !== null) {
        matchScore += avgRating * 4;
        if (avgRating >= 4.5) {
          matchReasons.push("Top rated");
        }
      }

      // Budget fit (20%)
      if (budget && pricing.min && pricing.max) {
        const avgPrice = (pricing.min + pricing.max) / 2;
        if (avgPrice <= budget * 0.3) { // Assume 30% of budget for this service
          matchScore += 20;
          matchReasons.push("Fits your budget");
        } else if (avgPrice <= budget * 0.4) {
          matchScore += 10;
        }
      }

      // Guest count fit (10%)
      if (guestCount && serviceType === "VENUE") {
        // This would need venue capacity info from the vendor profile
        matchScore += 10;
      }

      // Past booking bonus (15% personalization)
      if (preferredVendorIds.includes(vendor.id)) {
        matchScore += 15;
        matchReasons.push("You've booked before");
      }

      // Event type match (15%)
      // This would use more sophisticated matching based on vendor history
      matchScore += 10;

      // Availability bonus
      if (isAvailable) {
        matchScore += 5;
      }

      return {
        vendorId: vendor.id,
        businessName: vendor.business_name,
        businessType: serviceType,
        description: vendor.description || "",
        pricingMin: pricing.min || 0,
        pricingMax: pricing.max || 0,
        reliabilityScore: Number(vendor.reliability_score),
        avgRating,
        reviewCount,
        matchScore: Math.min(Math.round(matchScore), 100),
        matchReasons: matchReasons.slice(0, 3),
        isAvailable,
      };
    });

    // Sort by match score, available first
    results[serviceType] = recommendations
      .sort((a, b) => {
        if (a.isAvailable !== b.isAvailable) {
          return a.isAvailable ? -1 : 1;
        }
        return b.matchScore - a.matchScore;
      })
      .slice(0, 6);
  }

  return results as Record<ServiceType, VendorRecommendation[]>;
}

// Get "customers also booked" suggestions
export async function getCustomersAlsoBooked(
  eventType: string,
  bookedVendorIds: string[],
  serviceType?: ServiceType
): Promise<CustomerAlsoBooked[]> {
  const supabase = await createSupabaseServerClient();

  if (bookedVendorIds.length === 0) {
    return [];
  }

  // Find events that booked these vendors
  const { data: relatedBookings, error } = await supabase
    .from("bookings")
    .select(`
      event_id,
      vendor:vendor_profiles!inner(id, business_name, business_type)
    `)
    .in("vendor_id", bookedVendorIds)
    .eq("status", "COMPLETED")
    .limit(100);

  if (error || !relatedBookings || relatedBookings.length === 0) {
    return [];
  }

  // Get other bookings from those events
  const eventIds = relatedBookings.map(b => b.event_id);
  
  const { data: otherBookings } = await supabase
    .from("bookings")
    .select(`
      vendor_id,
      vendor:vendor_profiles!inner(id, business_name, business_type)
    `)
    .in("event_id", eventIds)
    .not("vendor_id", "in", `(${bookedVendorIds.join(",")})`)
    .eq("status", "COMPLETED");

  if (!otherBookings) {
    return [];
  }

  // Count occurrences
  const counts = new Map<string, { 
    vendorId: string; 
    businessName: string; 
    serviceType: ServiceType;
    count: number;
  }>();

  for (const booking of otherBookings) {
    const vendor = booking.vendor as unknown as { 
      id: string; 
      business_name: string; 
      business_type: ServiceType;
    };
    
    if (serviceType && vendor.business_type !== serviceType) {
      continue;
    }

    const existing = counts.get(vendor.id);
    if (existing) {
      existing.count++;
    } else {
      counts.set(vendor.id, {
        vendorId: vendor.id,
        businessName: vendor.business_name,
        serviceType: vendor.business_type,
        count: 1,
      });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(item => ({
      serviceType: item.serviceType,
      vendorId: item.vendorId,
      businessName: item.businessName,
      bookingCount: item.count,
    }));
}

// Get personalized ranking for search results
export async function getPersonalizedRanking(
  vendorIds: string[],
  eventType?: string,
  budget?: number
): Promise<PersonalizedRanking[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  
  if (vendorIds.length === 0) {
    return [];
  }

  // Get vendor details
  const { data: vendors, error } = await supabase
    .from("vendor_profiles")
    .select("id, business_name, business_type, reliability_score, pricing")
    .in("id", vendorIds);

  if (error || !vendors) {
    return [];
  }

  // Get reviews
  const { data: reviews } = await supabase
    .from("reviews")
    .select("reviewee_id, rating")
    .in("reviewee_id", vendorIds);

  const ratingsMap = new Map<string, { total: number; count: number }>();
  for (const review of reviews || []) {
    const existing = ratingsMap.get(review.reviewee_id);
    if (existing) {
      existing.total += review.rating;
      existing.count++;
    } else {
      ratingsMap.set(review.reviewee_id, { total: review.rating, count: 1 });
    }
  }

  // Get user's past bookings for personalization
  let pastVendorIds: string[] = [];
  if (user) {
    const { data: bookings } = await supabase
      .from("bookings")
      .select("vendor_id")
      .eq("customer_id", user.id)
      .in("status", ["PAID", "COMPLETED"]);
    
    pastVendorIds = (bookings || []).map(b => b.vendor_id);
  }

  return vendors.map(vendor => {
    const rating = ratingsMap.get(vendor.id);
    const avgRating = rating ? rating.total / rating.count : null;
    const pricing = vendor.pricing as { min?: number; max?: number } || {};

    // Base score (0-70)
    let baseScore = Number(vendor.reliability_score) * 7; // 0-35
    if (avgRating) {
      baseScore += avgRating * 7; // 0-35
    }

    // Personalization boost (0-30)
    let personalizationBoost = 0;
    const reasons: string[] = [];

    if (pastVendorIds.includes(vendor.id)) {
      personalizationBoost += 20;
      reasons.push("Booked before");
    }

    if (budget && pricing.min && pricing.max) {
      const avgPrice = (pricing.min + pricing.max) / 2;
      if (avgPrice <= budget) {
        personalizationBoost += 10;
        reasons.push("Within budget");
      }
    }

    return {
      vendorId: vendor.id,
      businessName: vendor.business_name,
      businessType: vendor.business_type as ServiceType,
      baseScore: Math.round(baseScore),
      personalizationBoost: Math.round(personalizationBoost),
      finalScore: Math.round(baseScore + personalizationBoost),
      reasons,
    };
  }).sort((a, b) => b.finalScore - a.finalScore);
}

// Get trending vendors
export async function getTrendingVendors(
  city?: string,
  limit: number = 5
): Promise<VendorRecommendation[]> {
  const supabase = await createSupabaseServerClient();

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  // Get vendors with most completed bookings in last 30 days
  let query = supabase
    .from("bookings")
    .select(`
      vendor:vendor_profiles!inner(
        id,
        business_name,
        business_type,
        description,
        pricing,
        reliability_score,
        service_areas
      )
    `)
    .eq("status", "COMPLETED")
    .gte("paid_at", thirtyDaysAgo);

  const { data: bookings, error } = await query;

  if (error || !bookings) {
    return [];
  }

  // Count by vendor
  const vendorCounts = new Map<string, { 
    count: number; 
    vendor: VendorRecommendation["vendorId"] & {
      business_name: string;
      business_type: ServiceType;
      description: string;
      pricing: { min?: number; max?: number };
      reliability_score: number;
    };
  }>();

  for (const booking of bookings) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const vendor = booking.vendor as any;
    
    if (city && !(vendor as unknown as { service_areas: string[] }).service_areas?.includes(city)) {
      continue;
    }

    const existing = vendorCounts.get(vendor.id);
    if (existing) {
      existing.count++;
    } else {
      vendorCounts.set(vendor.id, { count: 1, vendor });
    }
  }

  // Get ratings
  const vendorIds = Array.from(vendorCounts.keys());
  const { data: reviews } = await supabase
    .from("reviews")
    .select("reviewee_id, rating")
    .in("reviewee_id", vendorIds);

  const ratingsMap = new Map<string, { total: number; count: number }>();
  for (const review of reviews || []) {
    const existing = ratingsMap.get(review.reviewee_id);
    if (existing) {
      existing.total += review.rating;
      existing.count++;
    } else {
      ratingsMap.set(review.reviewee_id, { total: review.rating, count: 1 });
    }
  }

  return Array.from(vendorCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ count, vendor }) => {
      const vendorAny = vendor as any;
      const rating = ratingsMap.get(vendorAny.id);
      const avgRating = rating ? rating.total / rating.count : null;
      const pricing = vendorAny.pricing || {};

      return {
        vendorId: vendorAny.id,
        businessName: vendorAny.business_name,
        businessType: vendorAny.business_type,
        description: vendorAny.description || "",
        pricingMin: pricing.min || 0,
        pricingMax: pricing.max || 0,
        reliabilityScore: Number(vendorAny.reliability_score),
        avgRating,
        reviewCount: rating?.count || 0,
        matchScore: Math.min(count * 10, 100), // Trending score based on booking count
        matchReasons: [`${count} bookings this month`, "Trending now"],
        isAvailable: true,
      };
    });
}
