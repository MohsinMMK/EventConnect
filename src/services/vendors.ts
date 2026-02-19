import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { VendorProfile, ServiceType } from "@/types/domain";

export type AvailabilityState =
  | "AVAILABLE"
  | "LIMITED"
  | "BUSY"
  | "BLOCKED"
  | "PENDING_REQUEST";

export interface VendorWithAvailability extends VendorProfile {
  availabilityScore: number;
  availabilityState: AvailabilityState;
}

/**
 * Calculate availability score (0-100) based on slots
 */
export function getAvailabilityScore(vendor: VendorProfile): number {
  if (vendor.totalMonthlySlots <= 0) {
    return 0;
  }

  const available = Math.max(vendor.totalMonthlySlots - vendor.usedMonthlySlots, 0);
  return Math.round((available / vendor.totalMonthlySlots) * 100);
}

/**
 * Determine availability state based on score and blocked dates
 */
export function getAvailabilityState(vendor: VendorProfile, eventDate?: string): AvailabilityState {
  if (eventDate && vendor.blockedDates.includes(eventDate)) {
    return "BLOCKED";
  }

  const score = getAvailabilityScore(vendor);

  if (score >= 70) {
    return "AVAILABLE";
  }
  if (score >= 30) {
    return "LIMITED";
  }
  if (score > 0) {
    return "BUSY";
  }

  return "BLOCKED";
}

/**
 * List all vendors with availability info
 */
export async function listVendors(eventDate?: string): Promise<VendorWithAvailability[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("*")
    .eq("is_suspended", false)
    .order("reliability_score", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch vendors: ${error.message}`);
  }

  return (data ?? []).map((v) => {
    const vendor = toVendorProfile(v);
    return {
      ...vendor,
      availabilityScore: getAvailabilityScore(vendor),
      availabilityState: getAvailabilityState(vendor, eventDate),
    };
  });
}

/**
 * Get multiple vendors by their IDs
 */
export async function getVendorsByIds(vendorIds: string[]): Promise<VendorProfile[]> {
  if (vendorIds.length === 0) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("*")
    .in("id", vendorIds);

  if (error) {
    throw new Error(`Failed to fetch vendors: ${error.message}`);
  }

  return (data ?? []).map(toVendorProfile);
}

/**
 * Get vendor by ID
 */
export async function getVendorById(vendorId: string): Promise<VendorProfile | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("*")
    .eq("id", vendorId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch vendor: ${error.message}`);
  }

  return data ? toVendorProfile(data) : null;
}

/**
 * Get vendor by user ID
 */
export async function getVendorByUserId(userId: string): Promise<VendorProfile | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch vendor: ${error.message}`);
  }

  return data ? toVendorProfile(data) : null;
}

/**
 * Update vendor profile
 */
export async function updateVendorProfile(
  vendorId: string,
  updates: Partial<{
    businessName: string;
    description: string;
    serviceAreas: string[];
    pricingMin: number;
    pricingMax: number;
    totalMonthlySlots: number;
  }>
): Promise<VendorProfile> {
  const supabase = await createSupabaseServerClient();
  
  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.businessName !== undefined) update.business_name = updates.businessName;
  if (updates.description !== undefined) update.description = updates.description;
  if (updates.serviceAreas !== undefined) update.service_areas = updates.serviceAreas;
  if (updates.pricingMin !== undefined || updates.pricingMax !== undefined) {
    update.pricing = {
      min: updates.pricingMin,
      max: updates.pricingMax,
    };
  }
  if (updates.totalMonthlySlots !== undefined) update.total_monthly_slots = updates.totalMonthlySlots;

  const { data, error } = await supabase
    .from("vendor_profiles")
    .update(update)
    .eq("id", vendorId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update vendor profile: ${error.message}`);
  }

  return toVendorProfile(data);
}

/**
 * Block dates for a vendor
 */
export async function blockVendorDates(
  vendorId: string,
  dates: string[],
  reason?: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  
  const records = dates.map((date) => ({
    vendor_id: vendorId,
    blocked_date: date,
    reason: reason ?? null,
  }));

  const { error } = await supabase
    .from("vendor_blocked_dates")
    .insert(records);

  if (error) {
    throw new Error(`Failed to block vendor dates: ${error.message}`);
  }
}

/**
 * Unblock dates for a vendor
 */
export async function unblockVendorDates(
  vendorId: string,
  dates: string[]
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase
    .from("vendor_blocked_dates")
    .delete()
    .eq("vendor_id", vendorId)
    .in("blocked_date", dates);

  if (error) {
    throw new Error(`Failed to unblock vendor dates: ${error.message}`);
  }
}

/**
 * Update vendor's Stripe Connect account ID
 */
export async function updateVendorStripeAccountId(
  vendorId: string,
  stripeAccountId: string
): Promise<VendorProfile> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .update({
      stripe_connect_account_id: stripeAccountId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vendorId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update vendor Stripe account: ${error.message}`);
  }

  return toVendorProfile(data);
}

/**
 * Get vendor's Stripe Connect account ID
 */
export async function getVendorStripeAccountId(vendorId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("stripe_connect_account_id")
    .eq("id", vendorId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch vendor Stripe account: ${error.message}`);
  }

  return data?.stripe_connect_account_id ?? null;
}

/**
 * Decrement vendor reliability score
 */
export async function decrementVendorReliabilityScore(
  vendorId: string,
  decrement: number
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.rpc("decrement_reliability_score", {
    p_vendor_id: vendorId,
    p_decrement: decrement,
  });

  if (error) {
    throw new Error(`Failed to decrement reliability score: ${error.message}`);
  }
}

/**
 * Convert database row to VendorProfile
 */
function toVendorProfile(row: Record<string, unknown>): VendorProfile {
  // Parse pricing from JSONB
  const pricing = row.pricing as { min?: number; max?: number } | undefined;
  
  return {
    id: row.id as string,
    userId: row.user_id as string,
    businessName: row.business_name as string,
    businessType: row.business_type as ServiceType,
    description: (row.description as string) ?? "",
    serviceAreas: (row.service_areas as string[]) ?? [],
    pricingMin: pricing?.min ?? 0,
    pricingMax: pricing?.max ?? 0,
    totalMonthlySlots: row.total_monthly_slots as number,
    usedMonthlySlots: row.used_monthly_slots as number,
    reliabilityScore: row.reliability_score as number,
    isVerified: row.is_verified as boolean,
    isSuspended: row.is_suspended as boolean,
    stripeConnectAccountId: row.stripe_connect_account_id as string | undefined,
    blockedDates: (row.blocked_dates as string[]) ?? [],
  };
}
