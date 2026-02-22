/**
 * Admin Audit Types
 * 
 * TypeScript types for the admin audit system.
 * These types correspond to the database schema defined in
 * supabase/migrations/20260224_admin_actions_table.sql
 */

// Admin action types (matches admin_action_type enum)
export type AdminActionType =
  | 'VENDOR_SUSPEND'
  | 'VENDOR_UNSUSPEND'
  | 'VENDOR_VERIFY'
  | 'VENDOR_REJECT'
  | 'PENALTY_WAIVE'
  | 'PENALTY_REINSTATE'
  | 'DISPUTE_RESOLVE'
  | 'BOOKING_CANCEL'
  | 'BOOKING_REFUND';

// Admin target types (matches admin_target_type enum)
export type AdminTargetType =
  | 'VENDOR'
  | 'BOOKING'
  | 'PENALTY'
  | 'DISPUTE'
  | 'USER';

// Core admin action entity
export interface AdminActionEntity {
  id: string;
  adminId: string;
  actionType: AdminActionType;
  targetEntityType: AdminTargetType;
  targetEntityId: string;
  actionSummary: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

// Admin action with admin details (for display)
export interface AdminActionWithDetails extends AdminActionEntity {
  adminName: string;
  adminEmail: string;
}

// Dispute resolution details
export interface DisputeResolutionDetails {
  id: string;
  adminActionId: string;
  bookingId: string;
  resolutionType: string;
  customerRefundAmount: number;
  vendorPayoutAmount: number;
  adminNotes: string | null;
  createdAt: string;
}

// Penalty waiver details
export interface PenaltyWaiverDetails {
  id: string;
  adminActionId: string;
  penaltyId: string;
  waivedAmount: number;
  remainingAmount: number;
  waiverReason: string;
  createdAt: string;
}

// Metadata types for specific actions
export interface VendorSuspendMetadata {
  reason: string;
  previousStatus: 'active' | 'suspended';
}

export interface VendorVerifyMetadata {
  previousStatus: 'unverified' | 'verified';
  verifiedDocuments?: string[];
}

export interface BookingCancelMetadata {
  reason: string;
  notifyCustomer: boolean;
  notifyVendor: boolean;
}

export interface BookingRefundMetadata {
  refundAmount: number;
  refundReason: string;
  paymentGatewayRef?: string;
}

// Union type for all metadata types
export type AdminActionMetadata =
  | VendorSuspendMetadata
  | VendorVerifyMetadata
  | BookingCancelMetadata
  | BookingRefundMetadata
  | Record<string, unknown>;

// Filter options for querying admin actions
export interface AdminActionFilter {
  actionType?: AdminActionType;
  adminId?: string;
  targetEntityType?: AdminTargetType;
  targetEntityId?: string;
  dateFrom?: string;
  dateTo?: string;
}

// Pagination options
export interface PaginationOptions {
  page?: number;
  pageSize?: number;
}

// Paginated result
export interface PaginatedAdminActions {
  actions: AdminActionWithDetails[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Input for logging a new admin action
export interface LogAdminActionInput {
  actionType: AdminActionType;
  targetEntityType: AdminTargetType;
  targetEntityId: string;
  actionSummary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

// Input for dispute resolution details
export interface LogDisputeResolutionInput {
  adminActionId: string;
  bookingId: string;
  resolutionType: string;
  customerRefundAmount: number;
  vendorPayoutAmount: number;
  adminNotes?: string;
}

// Input for penalty waiver details
export interface LogPenaltyWaiverInput {
  adminActionId: string;
  penaltyId: string;
  waivedAmount: number;
  remainingAmount: number;
  waiverReason: string;
}
