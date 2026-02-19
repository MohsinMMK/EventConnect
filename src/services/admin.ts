"use server";

import type { BookingEntity, VendorProfile, PenaltyEntity } from "@/types/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import type { 
  AdminAction, 
  Dispute, 
  DisputeMessage, 
  AdminMetrics,
  BookingsFilter,
  BookingWithDetails,
  PenaltyWithDetails,
  VendorWithDetails
} from "./admin-types";

// Admin metrics

export async function getAdminMetrics(): Promise<AdminMetrics> {
  const supabase = await createSupabaseServerClient();

  // Get counts in parallel
  const [
    { count: totalBookings },
    { count: activeBookings },
    { count: disputedBookings },
    { count: pendingVerifications },
    { count: suspendedVendors },
    { data: penalties },
  ] = await Promise.all([
    supabase.from("bookings").select("*", { count: "exact", head: true }),
    supabase.from("bookings").select("*", { count: "exact", head: true }).in("status", ["PENDING", "ACCEPTED", "PAID"]),
    supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "DISPUTED"),
    supabase.from("vendor_profiles").select("*", { count: "exact", head: true }).eq("is_verified", false),
    supabase.from("vendor_profiles").select("*", { count: "exact", head: true }).eq("is_suspended", true),
    supabase.from("penalties").select("amount, amount_recovered, status").in("status", ["OUTSTANDING", "PARTIALLY_RECOVERED"]),
  ]);

  const outstandingPenalties = penalties?.length ?? 0;
  const totalOutstandingPenaltyAmount = (penalties ?? []).reduce(
    (sum, p) => sum + Number(p.amount) - Number(p.amount_recovered),
    0
  );

  return {
    totalBookings: totalBookings ?? 0,
    activeBookings: activeBookings ?? 0,
    disputedBookings: disputedBookings ?? 0,
    pendingVerifications: pendingVerifications ?? 0,
    outstandingPenalties,
    totalOutstandingPenaltyAmount,
    suspendedVendors: suspendedVendors ?? 0,
  };
}

// Bookings with filtering

export async function getBookingsWithDetails(filter?: BookingsFilter): Promise<BookingWithDetails[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("bookings")
    .select(`
      *,
      events:event_id (event_name, event_date),
      vendor:vendor_id (business_name),
      customer:customer_id (full_name)
    `);

  if (filter?.status) {
    query = query.eq("status", filter.status);
  }

  if (filter?.vendorId) {
    query = query.eq("vendor_id", filter.vendorId);
  }

  if (filter?.customerId) {
    query = query.eq("customer_id", filter.customerId);
  }

  const { data: bookings, error } = await query.order("created_at", { ascending: false });

  if (error || !bookings) {
    console.error("Error fetching bookings:", error);
    return [];
  }

  // Map to domain type with details
  let results = bookings.map((b: any) => ({
    id: b.id,
    eventId: b.event_id,
    customerId: b.customer_id,
    vendorId: b.vendor_id,
    serviceType: b.service_type,
    status: b.status,
    quotedPrice: Number(b.quoted_price),
    finalPrice: b.final_price ? Number(b.final_price) : undefined,
    platformFeeAmount: b.platform_fee_amount ? Number(b.platform_fee_amount) : undefined,
    vendorPayoutAmount: b.vendor_payout_amount ? Number(b.vendor_payout_amount) : undefined,
    requestSentAt: b.request_sent_at,
    expiresAt: b.expires_at,
    respondedAt: b.responded_at ?? undefined,
    paidAt: b.paid_at ?? undefined,
    cancelledAt: b.cancelled_at ?? undefined,
    customerName: b.customer?.full_name || "Unknown Customer",
    vendorName: b.vendor?.business_name || "Unknown Vendor",
    eventName: b.events?.event_name || "Unknown Event",
    eventDate: b.events?.event_date || "",
  }));

  if (filter?.searchQuery) {
    const search = filter.searchQuery.toLowerCase();
    results = results.filter(
      (b) =>
        b.id.toLowerCase().includes(search) ||
        b.customerName.toLowerCase().includes(search) ||
        b.vendorName.toLowerCase().includes(search) ||
        b.eventName.toLowerCase().includes(search)
    );
  }

  return results;
}

// Disputes - Note: Disputes table doesn't exist in schema yet, using bookings with DISPUTED status
export async function getDisputes(status?: string): Promise<Dispute[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("bookings")
    .select(`
      *,
      events:event_id (event_name),
      vendor:vendor_id (business_name),
      customer:customer_id (full_name)
    `)
    .eq("status", "DISPUTED");

  const { data: bookings, error } = await query.order("created_at", { ascending: false });

  if (error || !bookings) {
    console.error("Error fetching disputes:", error);
    return [];
  }

  return bookings.map((b: any, index: number) => ({
    id: `dispute-${index + 1}`,
    bookingId: b.id,
    customerId: b.customer_id,
    customerName: b.customer?.full_name || "Unknown Customer",
    vendorId: b.vendor_id,
    vendorName: b.vendor?.business_name || "Unknown Vendor",
    eventName: b.events?.event_name || "Unknown Event",
    customerComplaint: b.metadata?.dispute_reason || "No complaint details",
    status: "OPEN",
    createdAt: b.created_at,
    messages: [],
  }));
}

export async function getDisputeById(disputeId: string): Promise<Dispute | null> {
  const disputes = await getDisputes();
  return disputes.find((d) => d.id === disputeId) || null;
}

export async function getBookingDispute(bookingId: string): Promise<Dispute | null> {
  const disputes = await getDisputes();
  return disputes.find((d) => d.bookingId === bookingId) || null;
}

// Penalties with details

export async function getPenalties(status?: string): Promise<PenaltyWithDetails[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("penalties")
    .select(`
      *,
      vendor:vendor_id (business_name),
      booking:booking_id (service_type, quoted_price)
    `);

  if (status) {
    query = query.eq("status", status);
  }

  const { data: penalties, error } = await query.order("created_at", { ascending: false });

  if (error || !penalties) {
    console.error("Error fetching penalties:", error);
    return [];
  }

  return penalties.map((p: any) => ({
    id: p.id,
    vendorId: p.vendor_id,
    bookingId: p.booking_id,
    penaltyType: p.penalty_type,
    amount: Number(p.amount),
    amountRecovered: Number(p.amount_recovered),
    status: p.status,
    reason: p.reason,
    vendorName: p.vendor?.business_name || "Unknown Vendor",
    bookingDetails: p.booking ? `${p.booking.service_type} - ${p.booking.quoted_price}` : undefined,
  }));
}

export async function getPenaltyById(penaltyId: string): Promise<PenaltyWithDetails | null> {
  const penalties = await getPenalties();
  return penalties.find((p) => p.id === penaltyId) || null;
}

// Admin audit trail - Note: Admin actions table doesn't exist, returning mock data for now
export async function getAdminActions(filter?: {
  actionType?: string;
  adminId?: string;
  targetEntityType?: string;
}): Promise<AdminAction[]> {
  const supabase = await createSupabaseServerClient();

  // For now, return empty array - admin_actions table should be created if needed
  // This is a placeholder for future implementation
  return [];
}

// Vendors with details for admin

export async function getVendorsForAdmin(): Promise<VendorWithDetails[]> {
  const supabase = await createSupabaseServerClient();

  const { data: vendors, error } = await supabase
    .from("vendor_profiles")
    .select(`
      *,
      user:user_id (email, full_name),
      bookings:bookings (status)
    `);

  if (error || !vendors) {
    console.error("Error fetching vendors:", error);
    return [];
  }

  return vendors.map((v: any) => {
    const bookings = v.bookings || [];
    const pricing = v.pricing as { min?: number; max?: number } || {};

    return {
      id: v.id,
      userId: v.user_id,
      businessName: v.business_name,
      businessType: v.business_type,
      description: v.description || "",
      serviceAreas: v.service_areas || [],
      pricingMin: pricing.min || 0,
      pricingMax: pricing.max || 0,
      totalMonthlySlots: v.total_monthly_slots,
      usedMonthlySlots: v.used_monthly_slots,
      reliabilityScore: Number(v.reliability_score),
      isVerified: v.is_verified,
      isSuspended: v.is_suspended,
      stripeConnectAccountId: v.stripe_connect_account_id ?? undefined,
      blockedDates: [], // Would need separate query
      email: v.user?.email || "",
      fullName: v.user?.full_name || "",
      pendingBookings: bookings.filter((b: any) => b.status === "PENDING").length,
      totalBookings: bookings.length,
    };
  });
}

export async function getVendorForAdmin(vendorId: string): Promise<VendorWithDetails | null> {
  const vendors = await getVendorsForAdmin();
  return vendors.find((v) => v.id === vendorId) || null;
}

// Suspend/Unsuspend vendor
export async function suspendVendor(vendorId: string, reason: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({ is_suspended: true, updated_at: new Date().toISOString() })
    .eq("id", vendorId);

  if (error) {
    console.error("Error suspending vendor:", error);
    return false;
  }

  return true;
}

export async function unsuspendVendor(vendorId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({ is_suspended: false, updated_at: new Date().toISOString() })
    .eq("id", vendorId);

  if (error) {
    console.error("Error unsuspending vendor:", error);
    return false;
  }

  return true;
}

// Verify vendor
export async function verifyVendor(vendorId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({ is_verified: true, updated_at: new Date().toISOString() })
    .eq("id", vendorId);

  if (error) {
    console.error("Error verifying vendor:", error);
    return false;
  }

  return true;
}

// Waive penalty
export async function waivePenalty(penaltyId: string, reason: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("penalties")
    .update({ status: "WAIVED", reason: reason })
    .eq("id", penaltyId);

  if (error) {
    console.error("Error waiving penalty:", error);
    return false;
  }

  return true;
}

// Export bookings to CSV
export async function exportBookingsToCSV(bookings: BookingWithDetails[]): Promise<string> {
  const headers = [
    "Booking ID",
    "Event Name",
    "Event Date",
    "Customer",
    "Vendor",
    "Service Type",
    "Status",
    "Quoted Price",
    "Final Price",
    "Request Sent",
    "Responded",
    "Paid",
  ];

  const rows = bookings.map((b) => [
    b.id,
    b.eventName,
    b.eventDate,
    b.customerName,
    b.vendorName,
    b.serviceType,
    b.status,
    b.quotedPrice,
    b.finalPrice || "",
    b.requestSentAt,
    b.respondedAt || "",
    b.paidAt || "",
  ]);

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
}
