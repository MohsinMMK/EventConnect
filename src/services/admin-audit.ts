"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AdminActionEntity,
  AdminActionWithDetails,
  AdminActionFilter,
  PaginationOptions,
  PaginatedAdminActions,
  LogAdminActionInput,
  LogDisputeResolutionInput,
  LogPenaltyWaiverInput,
  DisputeResolutionDetails,
  PenaltyWaiverDetails,
  AdminActionType,
  AdminTargetType,
} from "./admin-audit-types";

// Local database row types (until Database types are regenerated)
interface AdminActionRow {
  id: string;
  admin_id: string;
  action_type: AdminActionType;
  target_entity_type: AdminTargetType;
  target_entity_id: string;
  action_summary: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

interface DisputeResolutionDetailsRow {
  id: string;
  admin_action_id: string;
  booking_id: string;
  resolution_type: string;
  customer_refund_amount: number;
  vendor_payout_amount: number;
  admin_notes: string | null;
  created_at: string;
}

interface PenaltyWaiverDetailsRow {
  id: string;
  admin_action_id: string;
  penalty_id: string;
  waived_amount: number;
  remaining_amount: number;
  waiver_reason: string;
  created_at: string;
}

/**
 * Map database row to AdminActionEntity
 */
function mapAdminActionRow(row: AdminActionRow): AdminActionEntity {
  return {
    id: row.id,
    adminId: row.admin_id,
    actionType: row.action_type,
    targetEntityType: row.target_entity_type,
    targetEntityId: row.target_entity_id,
    actionSummary: row.action_summary,
    metadata: (row.metadata as Record<string, unknown>) || {},
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    createdAt: row.created_at,
  };
}

/**
 * Map database row to DisputeResolutionDetails
 */
function mapDisputeResolutionDetailsRow(row: DisputeResolutionDetailsRow): DisputeResolutionDetails {
  return {
    id: row.id,
    adminActionId: row.admin_action_id,
    bookingId: row.booking_id,
    resolutionType: row.resolution_type,
    customerRefundAmount: Number(row.customer_refund_amount),
    vendorPayoutAmount: Number(row.vendor_payout_amount),
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
  };
}

/**
 * Map database row to PenaltyWaiverDetails
 */
function mapPenaltyWaiverDetailsRow(row: PenaltyWaiverDetailsRow): PenaltyWaiverDetails {
  return {
    id: row.id,
    adminActionId: row.admin_action_id,
    penaltyId: row.penalty_id,
    waivedAmount: Number(row.waived_amount),
    remainingAmount: Number(row.remaining_amount),
    waiverReason: row.waiver_reason,
    createdAt: row.created_at,
  };
}

/**
 * Log an admin action to the audit trail
 * 
 * @param input - The admin action details to log
 * @returns The created admin action entity, or null if creation failed
 */
export async function logAdminAction(
  input: LogAdminActionInput
): Promise<AdminActionEntity | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("admin_actions")
    .insert({
      action_type: input.actionType,
      target_entity_type: input.targetEntityType,
      target_entity_id: input.targetEntityId,
      action_summary: input.actionSummary,
      metadata: input.metadata || {},
      ip_address: input.ipAddress || null,
      user_agent: input.userAgent || null,
    })
    .select()
    .single();

  if (error || !data) {
    console.error("Error logging admin action:", error);
    return null;
  }

  return mapAdminActionRow(data);
}

/**
 * Log dispute resolution details
 * 
 * @param input - The dispute resolution details to log
 * @returns The created dispute resolution details, or null if creation failed
 */
export async function logDisputeResolution(
  input: LogDisputeResolutionInput
): Promise<DisputeResolutionDetails | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("dispute_resolution_details")
    .insert({
      admin_action_id: input.adminActionId,
      booking_id: input.bookingId,
      resolution_type: input.resolutionType,
      customer_refund_amount: input.customerRefundAmount,
      vendor_payout_amount: input.vendorPayoutAmount,
      admin_notes: input.adminNotes || null,
    })
    .select()
    .single();

  if (error || !data) {
    console.error("Error logging dispute resolution details:", error);
    return null;
  }

  return mapDisputeResolutionDetailsRow(data);
}

/**
 * Log penalty waiver details
 * 
 * @param input - The penalty waiver details to log
 * @returns The created penalty waiver details, or null if creation failed
 */
export async function logPenaltyWaiver(
  input: LogPenaltyWaiverInput
): Promise<PenaltyWaiverDetails | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("penalty_waiver_details")
    .insert({
      admin_action_id: input.adminActionId,
      penalty_id: input.penaltyId,
      waived_amount: input.waivedAmount,
      remaining_amount: input.remainingAmount,
      waiver_reason: input.waiverReason,
    })
    .select()
    .single();

  if (error || !data) {
    console.error("Error logging penalty waiver details:", error);
    return null;
  }

  return mapPenaltyWaiverDetailsRow(data);
}

/**
 * Get admin actions with optional filtering and pagination
 * 
 * @param filter - Optional filters for the query
 * @param pagination - Optional pagination settings
 * @returns Paginated admin actions with admin details
 */
export async function getAdminActions(
  filter?: AdminActionFilter,
  pagination?: PaginationOptions
): Promise<PaginatedAdminActions> {
  const supabase = await createSupabaseServerClient();

  const page = pagination?.page ?? 1;
  const pageSize = pagination?.pageSize ?? 20;
  const offset = (page - 1) * pageSize;

  // Build the base query with user details
  let query = supabase
    .from("admin_actions")
    .select(
      `
      *,
      admin:admin_id (full_name, email)
    `,
      { count: "exact" }
    );

  // Apply filters
  if (filter?.actionType) {
    query = query.eq("action_type", filter.actionType);
  }

  if (filter?.adminId) {
    query = query.eq("admin_id", filter.adminId);
  }

  if (filter?.targetEntityType) {
    query = query.eq("target_entity_type", filter.targetEntityType);
  }

  if (filter?.targetEntityId) {
    query = query.eq("target_entity_id", filter.targetEntityId);
  }

  if (filter?.dateFrom) {
    query = query.gte("created_at", filter.dateFrom);
  }

  if (filter?.dateTo) {
    query = query.lte("created_at", filter.dateTo);
  }

  // Apply pagination and ordering
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (error || !data) {
    console.error("Error fetching admin actions:", error);
    return {
      actions: [],
      totalCount: 0,
      page,
      pageSize,
      totalPages: 0,
    };
  }

  const totalCount = count ?? 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Map to typed objects with admin details
  const actions: AdminActionWithDetails[] = data.map((row: any) => {
    const baseAction = mapAdminActionRow(row);
    return {
      ...baseAction,
      adminName: row.admin?.full_name || "Unknown Admin",
      adminEmail: row.admin?.email || "",
    };
  });

  return {
    actions,
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

/**
 * Get all actions for a specific target entity
 * 
 * @param targetEntityType - The type of entity
 * @param targetEntityId - The ID of the entity
 * @returns Array of admin actions for the target entity
 */
export async function getActionsForTarget(
  targetEntityType: string,
  targetEntityId: string
): Promise<AdminActionWithDetails[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("admin_actions")
    .select(
      `
      *,
      admin:admin_id (full_name, email)
    `
    )
    .eq("target_entity_type", targetEntityType)
    .eq("target_entity_id", targetEntityId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    console.error("Error fetching actions for target:", error);
    return [];
  }

  return data.map((row: any) => {
    const baseAction = mapAdminActionRow(row);
    return {
      ...baseAction,
      adminName: row.admin?.full_name || "Unknown Admin",
      adminEmail: row.admin?.email || "",
    };
  });
}

/**
 * Get dispute resolution details for an admin action
 * 
 * @param adminActionId - The ID of the admin action
 * @returns The dispute resolution details, or null if not found
 */
export async function getDisputeResolutionDetails(
  adminActionId: string
): Promise<DisputeResolutionDetails | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("dispute_resolution_details")
    .select("*")
    .eq("admin_action_id", adminActionId)
    .single();

  if (error || !data) {
    if (error?.code !== "PGRST116") {
      // Not found is okay, other errors should be logged
      console.error("Error fetching dispute resolution details:", error);
    }
    return null;
  }

  return mapDisputeResolutionDetailsRow(data);
}

/**
 * Get penalty waiver details for an admin action
 * 
 * @param adminActionId - The ID of the admin action
 * @returns The penalty waiver details, or null if not found
 */
export async function getPenaltyWaiverDetails(
  adminActionId: string
): Promise<PenaltyWaiverDetails | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("penalty_waiver_details")
    .select("*")
    .eq("admin_action_id", adminActionId)
    .single();

  if (error || !data) {
    if (error?.code !== "PGRST116") {
      // Not found is okay, other errors should be logged
      console.error("Error fetching penalty waiver details:", error);
    }
    return null;
  }

  return mapPenaltyWaiverDetailsRow(data);
}

/**
 * Get a single admin action by ID
 * 
 * @param actionId - The ID of the admin action
 * @returns The admin action with details, or null if not found
 */
export async function getAdminActionById(
  actionId: string
): Promise<AdminActionWithDetails | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("admin_actions")
    .select(
      `
      *,
      admin:admin_id (full_name, email)
    `
    )
    .eq("id", actionId)
    .single();

  if (error || !data) {
    console.error("Error fetching admin action:", error);
    return null;
  }

  const baseAction = mapAdminActionRow(data);
  return {
    ...baseAction,
    adminName: data.admin?.full_name || "Unknown Admin",
    adminEmail: data.admin?.email || "",
  };
}
