import type { BookingEntity, VendorProfile, PenaltyEntity } from "@/types/domain";

// Admin action type
export interface AdminAction {
  id: string;
  adminId: string;
  adminName: string;
  actionType: "DISPUTE_RESOLUTION" | "VENDOR_SUSPENSION" | "PENALTY_WAIVER" | "VENDOR_VERIFICATION" | "REFUND_PROCESSED";
  targetEntityType: "BOOKING" | "VENDOR" | "PENALTY";
  targetEntityId: string;
  targetEntityName: string;
  reason: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// Dispute type
export interface Dispute {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  vendorId: string;
  vendorName: string;
  eventName: string;
  customerComplaint: string;
  vendorResponse?: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED";
  resolution?: "CUSTOMER_FAVOR" | "VENDOR_FAVOR" | "SPLIT";
  refundAmount?: number;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  messages: DisputeMessage[];
}

export interface DisputeMessage {
  id: string;
  senderType: "CUSTOMER" | "VENDOR" | "ADMIN";
  senderName: string;
  content: string;
  createdAt: string;
}

// Admin metrics
export interface AdminMetrics {
  totalBookings: number;
  activeBookings: number;
  disputedBookings: number;
  pendingVerifications: number;
  outstandingPenalties: number;
  totalOutstandingPenaltyAmount: number;
  suspendedVendors: number;
}

// Bookings with filtering
export interface BookingsFilter {
  status?: string;
  vendorId?: string;
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  searchQuery?: string;
}

export interface BookingWithDetails extends BookingEntity {
  customerName: string;
  vendorName: string;
  eventName: string;
  eventDate: string;
}

// Penalties with details
export interface PenaltyWithDetails extends PenaltyEntity {
  vendorName: string;
  bookingDetails?: string;
}

// Vendors with details for admin
export interface VendorWithDetails extends VendorProfile {
  email: string;
  fullName: string;
  pendingBookings: number;
  totalBookings: number;
}
