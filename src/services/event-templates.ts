"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import type { ServiceType } from "@/types/domain";

export type EventType = Database["public"]["Enums"]["event_type"];

export interface TimelineChecklistItem {
  weeksBefore: number;
  task: string;
  completed?: boolean;
}

export interface BudgetEstimate {
  venue?: number;
  catering?: number;
  decor?: number;
  photography?: number;
  dj?: number;
  avEquipment?: number;
  total: number;
}

export interface GuestRange {
  min: number;
  max: number;
}

export interface EventTemplate {
  id: string;
  name: string;
  description: string | null;
  eventType: EventType;
  isSystemTemplate: boolean;
  suggestedServices: ServiceType[];
  suggestedGuestRange: GuestRange;
  timelineChecklist: TimelineChecklistItem[];
  budgetEstimate: BudgetEstimate;
  usageCount: number;
  avgRating: number | null;
}

export interface SavedCustomTemplate {
  id: string;
  templateId: string | null;
  customName: string;
  customData: {
    services?: ServiceType[];
    guestRange?: GuestRange;
    notes?: string;
  };
  createdAt: string;
}

export interface VendorRecommendation {
  vendorId: string;
  businessName: string;
  businessType: ServiceType;
  pricingMin: number;
  pricingMax: number;
  reliabilityScore: number;
  avgRating: number | null;
  matchScore: number;
  matchReasons: string[];
}

// Get all system event templates
export async function getEventTemplates(
  eventType?: EventType
): Promise<EventTemplate[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("event_templates")
    .select("*")
    .eq("is_system_template", true)
    .eq("is_active", true)
    .order("usage_count", { ascending: false });

  if (eventType) {
    query = query.eq("event_type", eventType);
  }

  const { data, error } = await query;

  if (error || !data) {
    console.error("Error fetching event templates:", error);
    return [];
  }

  return data.map(mapTemplateFromDB);
}

// Get a single template by ID
export async function getEventTemplateById(id: string): Promise<EventTemplate | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("event_templates")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return null;
  }

  return mapTemplateFromDB(data);
}

// Get suggested vendors for a template
export async function getSuggestedVendorsForTemplate(
  templateId: string,
  eventDate?: string,
  city?: string,
  budget?: number
): Promise<Record<ServiceType, VendorRecommendation[]>> {
  const supabase = await createSupabaseServerClient();

  // Get template
  const { data: template } = await supabase
    .from("event_templates")
    .select("suggested_services, budget_estimate")
    .eq("id", templateId)
    .single();

  if (!template) {
    return {} as Record<ServiceType, VendorRecommendation[]>;
  }

  const suggestedServices = template.suggested_services as ServiceType[];
  const budgetEstimate = template.budget_estimate as BudgetEstimate;

  const results: Partial<Record<ServiceType, VendorRecommendation[]>> = {};

  for (const serviceType of suggestedServices) {
    // Get vendors for this service type
    let query = supabase
      .from("vendor_profiles")
      .select(`
        id,
        business_name,
        business_type,
        pricing,
        reliability_score,
        service_areas,
        bookings:bookings!inner(status)
      `)
      .eq("business_type", serviceType)
      .eq("is_verified", true)
      .eq("is_suspended", false);

    if (city) {
      query = query.contains("service_areas", [city]);
    }

    const { data: vendors, error } = await query.limit(10);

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

    // Calculate recommendations with match scores
    const recommendations: VendorRecommendation[] = vendors.map(vendor => {
      const pricing = vendor.pricing as { min?: number; max?: number } || {};
      const reviewCount = reviewCountsMap.get(vendor.id) || 0;
      const avgRating = reviewCount > 0 
        ? (ratingsMap.get(vendor.id) || 0) / reviewCount 
        : null;

      // Calculate match score (0-100)
      let matchScore = 0;
      const matchReasons: string[] = [];

      // Reliability score (30%)
      matchScore += Number(vendor.reliability_score) * 6;
      if (Number(vendor.reliability_score) >= 4.5) {
        matchReasons.push("Highly reliable");
      }

      // Rating (25%)
      if (avgRating !== null) {
        matchScore += avgRating * 5;
        if (avgRating >= 4.5) {
          matchReasons.push("Top rated");
        }
      }

      // Budget fit (25%)
      const serviceBudget = budgetEstimate[serviceType.toLowerCase() as keyof BudgetEstimate] as number || 0;
      if (serviceBudget > 0 && pricing.min && pricing.max) {
        const budgetFit = 1 - Math.abs((pricing.min + pricing.max) / 2 - serviceBudget) / serviceBudget;
        matchScore += Math.max(0, budgetFit * 25);
        if (budgetFit > 0.8) {
          matchReasons.push("Fits your budget");
        }
      }

      // Availability (20%) - simplified check
      const bookings = vendor.bookings as unknown as Array<{ status: string }>;
      const availableSlots = 10 - bookings.filter(b => b.status === "PAID" || b.status === "COMPLETED").length;
      matchScore += Math.min(availableSlots, 10) * 2;
      if (availableSlots > 5) {
        matchReasons.push("Good availability");
      }

      return {
        vendorId: vendor.id,
        businessName: vendor.business_name,
        businessType: serviceType,
        pricingMin: pricing.min || 0,
        pricingMax: pricing.max || 0,
        reliabilityScore: Number(vendor.reliability_score),
        avgRating,
        matchScore: Math.round(matchScore),
        matchReasons: matchReasons.slice(0, 3),
      };
    });

    // Sort by match score
    results[serviceType] = recommendations
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);
  }

  return results as Record<ServiceType, VendorRecommendation[]>;
}

// Save custom template
export async function saveCustomTemplate(
  templateId: string | null,
  customName: string,
  customData: SavedCustomTemplate["customData"]
): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("user_saved_templates")
    .insert({
      user_id: user.id,
      template_id: templateId,
      custom_name: customName,
      custom_data: customData,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

// Get user's saved templates
export async function getSavedTemplates(): Promise<SavedCustomTemplate[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("user_saved_templates")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map(row => ({
    id: row.id,
    templateId: row.template_id,
    customName: row.custom_name,
    customData: row.custom_data as SavedCustomTemplate["customData"],
    createdAt: row.created_at,
  }));
}

// Delete saved template
export async function deleteSavedTemplate(templateId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("user_saved_templates")
    .delete()
    .eq("id", templateId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Increment template usage count
export async function incrementTemplateUsage(templateId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();

  await supabase.rpc("increment", {
    table_name: "event_templates",
    column_name: "usage_count",
    row_id: templateId,
    increment_by: 1,
  });
}

// Helper function to map database row to domain type
function mapTemplateFromDB(row: Database["public"]["Tables"]["event_templates"]["Row"]): EventTemplate {
  const budgetEstimate = (row.budget_estimate as unknown as BudgetEstimate) || { total: 0 };
  const guestRange = (row.suggested_guest_range as unknown as GuestRange) || { min: 0, max: 0 };
  
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    eventType: row.event_type,
    isSystemTemplate: row.is_system_template,
    suggestedServices: (row.suggested_services as ServiceType[]) || [],
    suggestedGuestRange: guestRange,
    timelineChecklist: (row.timeline_checklist as unknown as TimelineChecklistItem[]) || [],
    budgetEstimate,
    usageCount: row.usage_count,
    avgRating: row.avg_rating,
  };
}
