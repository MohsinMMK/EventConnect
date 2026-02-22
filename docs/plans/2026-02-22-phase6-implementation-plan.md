# Phase 6: Admin Operations Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform static admin screens into fully operational tooling with controlled workflows and immutable audit trails.

**Architecture:** Hybrid audit trail with core `admin_actions` table for unified querying and type-specific detail tables for complex financial actions. Server-side audit logging injected into all admin actions.

**Tech Stack:** Next.js 16, TypeScript 5.9, Supabase PostgreSQL, shadcn/ui, TanStack Query

---

## Work Package 1: Audit Infrastructure (Foundation)

**Dependencies:** None  
**Blocks:** WP2, WP3, WP4, WP5

### Task 1.1: Create admin_actions migration

**Files:**
- Create: `supabase/migrations/20260224_admin_actions_table.sql`

**Step 1: Write migration**

```sql
-- Create enums
CREATE TYPE admin_action_type AS ENUM (
  'VENDOR_SUSPEND',
  'VENDOR_UNSUSPEND',
  'VENDOR_VERIFY',
  'VENDOR_REJECT',
  'PENALTY_WAIVE',
  'PENALTY_REINSTATE',
  'DISPUTE_RESOLVE',
  'BOOKING_CANCEL',
  'BOOKING_REFUND'
);

CREATE TYPE admin_target_type AS ENUM (
  'VENDOR',
  'BOOKING',
  'PENALTY',
  'DISPUTE',
  'USER'
);

-- Core audit table
CREATE TABLE admin_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  action_type admin_action_type NOT NULL,
  target_entity_type admin_target_type NOT NULL,
  target_entity_id UUID NOT NULL,
  action_summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_admin_actions_admin_id ON admin_actions(admin_id);
CREATE INDEX idx_admin_actions_target ON admin_actions(target_entity_type, target_entity_id);
CREATE INDEX idx_admin_actions_created_at ON admin_actions(created_at DESC);
CREATE INDEX idx_admin_actions_type ON admin_actions(action_type);

-- RLS
ALTER TABLE admin_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_view_actions" ON admin_actions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'
  )
);

-- Type-specific detail tables
CREATE TABLE dispute_resolution_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_action_id UUID NOT NULL REFERENCES admin_actions(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES bookings(id),
  resolution_type TEXT NOT NULL,
  customer_refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  vendor_payout_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE penalty_waiver_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_action_id UUID NOT NULL REFERENCES admin_actions(id) ON DELETE CASCADE,
  penalty_id UUID NOT NULL REFERENCES penalties(id),
  waived_amount NUMERIC(12,2) NOT NULL,
  remaining_amount NUMERIC(12,2) NOT NULL,
  waiver_reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Step 2: Run migration**

```bash
supabase db push
```

**Step 3: Commit**

```bash
git add supabase/migrations/20260224_admin_actions_table.sql
git commit -m "feat: add admin_actions audit trail tables"
```

---

### Task 1.2: Create admin-audit service

**Files:**
- Create: `src/services/admin-audit.ts`
- Create: `src/services/admin-audit-types.ts`

**Step 1: Create types file**

```typescript
// src/services/admin-audit-types.ts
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

export type AdminTargetType = 'VENDOR' | 'BOOKING' | 'PENALTY' | 'DISPUTE' | 'USER';

export interface LogAdminActionInput {
  actionType: AdminActionType;
  targetEntityType: AdminTargetType;
  targetEntityId: string;
  actionSummary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface AdminAction {
  id: string;
  adminId: string;
  actionType: AdminActionType;
  targetEntityType: AdminTargetType;
  targetEntityId: string;
  actionSummary: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface AdminActionFilters {
  actionType?: AdminActionType;
  adminId?: string;
  targetEntityType?: AdminTargetType;
  targetEntityId?: string;
  dateFrom?: string;
  dateTo?: string;
  searchQuery?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}
```

**Step 2: Create service**

```typescript
// src/services/admin-audit.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  LogAdminActionInput,
  AdminAction,
  AdminActionFilters,
  PaginationParams,
  AdminActionType,
  AdminTargetType,
} from "./admin-audit-types";

const DEFAULT_PAGE_SIZE = 20;

export async function logAdminAction(
  input: LogAdminActionInput
): Promise<{ success: true; actionId: string } | { success: false; error: string }> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("admin_actions")
    .insert({
      admin_id: input.adminId, // Will be set from auth context in middleware
      action_type: input.actionType,
      target_entity_type: input.targetEntityType,
      target_entity_id: input.targetEntityId,
      action_summary: input.actionSummary,
      metadata: input.metadata ?? {},
      ip_address: input.ipAddress,
      user_agent: input.userAgent,
    })
    .select("id")
    .single();

  if (error) {
    console.error("Failed to log admin action:", error);
    return { success: false, error: error.message };
  }

  return { success: true, actionId: data.id };
}

export async function getAdminActions(
  filters: AdminActionFilters = {},
  pagination: PaginationParams = {}
): Promise<{
  actions: AdminAction[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const supabase = await createSupabaseServerClient();
  
  const page = pagination.page ?? 1;
  const limit = pagination.limit ?? DEFAULT_PAGE_SIZE;
  const offset = (page - 1) * limit;

  let query = supabase
    .from("admin_actions")
    .select("*, admin:admin_id(full_name, email)", { count: "exact" });

  // Apply filters
  if (filters.actionType) {
    query = query.eq("action_type", filters.actionType);
  }
  if (filters.adminId) {
    query = query.eq("admin_id", filters.adminId);
  }
  if (filters.targetEntityType) {
    query = query.eq("target_entity_type", filters.targetEntityType);
  }
  if (filters.targetEntityId) {
    query = query.eq("target_entity_id", filters.targetEntityId);
  }
  if (filters.dateFrom) {
    query = query.gte("created_at", filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte("created_at", filters.dateTo);
  }

  // Search in summary
  if (filters.searchQuery) {
    query = query.ilike("action_summary", `%${filters.searchQuery}%`);
  }

  // Sort by newest first
  query = query.order("created_at", { ascending: false });

  // Pagination
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;

  if (error) {
    console.error("Failed to fetch admin actions:", error);
    return { actions: [], total: 0, page, totalPages: 0 };
  }

  const total = count ?? 0;

  return {
    actions: (data ?? []).map(mapAdminActionFromDb),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getActionsForTarget(
  targetType: AdminTargetType,
  targetId: string
): Promise<AdminAction[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("admin_actions")
    .select("*, admin:admin_id(full_name, email)")
    .eq("target_entity_type", targetType)
    .eq("target_entity_id", targetId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch actions for target:", error);
    return [];
  }

  return (data ?? []).map(mapAdminActionFromDb);
}

function mapAdminActionFromDb(row: any): AdminAction {
  return {
    id: row.id,
    adminId: row.admin_id,
    actionType: row.action_type,
    targetEntityType: row.target_entity_type,
    targetEntityId: row.target_entity_id,
    actionSummary: row.action_summary,
    metadata: row.metadata ?? {},
    ipAddress: row.ip_address,
    createdAt: row.created_at,
  };
}
```

**Step 3: Commit**

```bash
git add src/services/admin-audit-types.ts src/services/admin-audit.ts
git commit -m "feat: add admin audit service with logging and queries"
```

---

## Work Package 2: Enhance Existing Admin Actions with Audit

**Dependencies:** WP1  
**Blocks:** WP5

### Task 2.1: Add audit to suspend-vendor.ts

**Files:**
- Modify: `src/app/(admin)/actions/suspend-vendor.ts`

**Step 1: Add imports and update function**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

interface SuspendVendorInput {
  vendorId: string;
  reason: string;
  isPermanent?: boolean;
}

export async function suspendVendor(input: SuspendVendorInput) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();
  
  // Get current state for audit
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_name, is_suspended")
    .eq("id", input.vendorId)
    .single();

  // Update vendor status
  const { error } = await supabase
    .from("vendor_profiles")
    .update({ 
      is_suspended: true, 
      updated_at: new Date().toISOString() 
    })
    .eq("id", input.vendorId);

  if (error) {
    return { success: false, error: "Failed to suspend vendor" };
  }

  // Log admin action
  const headersList = await headers();
  await logAdminAction({
    actionType: 'VENDOR_SUSPEND',
    targetEntityType: 'VENDOR',
    targetEntityId: input.vendorId,
    actionSummary: `Suspended vendor "${vendor?.business_name}"${input.isPermanent ? ' permanently' : ''}: ${input.reason.substring(0, 100)}`,
    metadata: {
      reason: input.reason,
      isPermanent: input.isPermanent ?? false,
      previousState: vendor?.is_suspended ? 'SUSPENDED' : 'ACTIVE',
      newState: 'SUSPENDED',
      vendorName: vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  revalidatePath("/admin/vendors");
  revalidatePath("/admin/dashboard");
  
  return { success: true };
}

export async function unsuspendVendor(vendorId: string, reason: string) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_name, is_suspended")
    .eq("id", vendorId)
    .single();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({ 
      is_suspended: false, 
      updated_at: new Date().toISOString() 
    })
    .eq("id", vendorId);

  if (error) {
    return { success: false, error: "Failed to unsuspend vendor" };
  }

  const headersList = await headers();
  await logAdminAction({
    actionType: 'VENDOR_UNSUSPEND',
    targetEntityType: 'VENDOR',
    targetEntityId: vendorId,
    actionSummary: `Unsuspended vendor "${vendor?.business_name}": ${reason.substring(0, 100)}`,
    metadata: {
      reason,
      previousState: 'SUSPENDED',
      newState: 'ACTIVE',
      vendorName: vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  revalidatePath("/admin/vendors");
  revalidatePath("/admin/dashboard");
  
  return { success: true };
}
```

**Step 2: Commit**

```bash
git add src/app/(admin)/actions/suspend-vendor.ts
git commit -m "feat: add audit logging to vendor suspension actions"
```

---

### Task 2.2: Add audit to verify-vendor.ts

**Files:**
- Modify: `src/app/(admin)/actions/verify-vendor.ts`

**Step 1: Update with audit logging**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

export async function verifyVendor(vendorId: string) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_name, is_verified")
    .eq("id", vendorId)
    .single();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({ 
      is_verified: true, 
      updated_at: new Date().toISOString() 
    })
    .eq("id", vendorId);

  if (error) {
    return { success: false, error: "Failed to verify vendor" };
  }

  const headersList = await headers();
  await logAdminAction({
    actionType: 'VENDOR_VERIFY',
    targetEntityType: 'VENDOR',
    targetEntityId: vendorId,
    actionSummary: `Verified vendor "${vendor?.business_name}"`,
    metadata: {
      previousState: vendor?.is_verified ? 'VERIFIED' : 'UNVERIFIED',
      newState: 'VERIFIED',
      vendorName: vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  revalidatePath("/admin/vendors");
  return { success: true };
}
```

**Step 2: Commit**

```bash
git add src/app/(admin)/actions/verify-vendor.ts
git commit -m "feat: add audit logging to vendor verification"
```

---

### Task 2.3: Add audit to waive-penalty.ts

**Files:**
- Modify: `src/app/(admin)/actions/waive-penalty.ts`

**Step 1: Update with audit and detail table**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

interface WaivePenaltyInput {
  penaltyId: string;
  reason: string;
  waiveAmount?: number; // Optional partial waiver
}

export async function waivePenalty(input: WaivePenaltyInput) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  // Get penalty details
  const { data: penalty } = await supabase
    .from("penalties")
    .select("*, vendor:vendor_id(business_name)")
    .eq("id", input.penaltyId)
    .single();

  if (!penalty) {
    return { success: false, error: "Penalty not found" };
  }

  const currentAmount = Number(penalty.amount) - Number(penalty.amount_recovered);
  const waiveAmount = input.waiveAmount ?? currentAmount;
  const remainingAmount = Math.max(0, currentAmount - waiveAmount);

  // Update penalty
  const { error } = await supabase
    .from("penalties")
    .update({
      status: remainingAmount > 0 ? 'PARTIALLY_RECOVERED' : 'WAIVED',
      amount_recovered: Number(penalty.amount_recovered) + waiveAmount,
      reason: input.reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.penaltyId);

  if (error) {
    return { success: false, error: "Failed to waive penalty" };
  }

  // Log admin action
  const headersList = await headers();
  const actionResult = await logAdminAction({
    actionType: 'PENALTY_WAIVE',
    targetEntityType: 'PENALTY',
    targetEntityId: input.penaltyId,
    actionSummary: `Waived ₹${waiveAmount} penalty for "${penalty.vendor?.business_name}": ${input.reason.substring(0, 80)}`,
    metadata: {
      reason: input.reason,
      waivedAmount: waiveAmount,
      remainingAmount,
      originalAmount: penalty.amount,
      vendorName: penalty.vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  // Create detail record if full action logged
  if (actionResult.success) {
    await supabase.from("penalty_waiver_details").insert({
      admin_action_id: actionResult.actionId,
      penalty_id: input.penaltyId,
      waived_amount: waiveAmount,
      remaining_amount: remainingAmount,
      waiver_reason: input.reason,
    });
  }

  revalidatePath("/admin/penalties");
  revalidatePath("/admin/dashboard");

  return { success: true };
}
```

**Step 2: Commit**

```bash
git add src/app/(admin)/actions/waive-penalty.ts
git commit -m "feat: add audit logging to penalty waiver with detail table"
```

---

### Task 2.4: Add audit to resolve-dispute.ts

**Files:**
- Modify: `src/app/(admin)/actions/resolve-dispute.ts`

**Step 1: Update with audit and detail table**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

interface ResolveDisputeInput {
  bookingId: string;
  resolution: "CUSTOMER_WINS" | "VENDOR_WINS" | "SPLIT";
  customerRefundAmount: number;
  vendorPayoutAmount: number;
  notes: string;
}

export async function resolveDispute(input: ResolveDisputeInput) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  // Get booking details
  const { data: booking } = await supabase
    .from("bookings")
    .select("*, vendor:vendor_id(business_name), customer:customer_id(full_name)")
    .eq("id", input.bookingId)
    .eq("status", "DISPUTED")
    .single();

  if (!booking) {
    return { success: false, error: "Booking not found or not in disputed status" };
  }

  // Update booking
  const { error: updateError } = await supabase
    .from("bookings")
    .update({
      status: "COMPLETED",
      dispute_resolution: input.resolution,
      dispute_resolved_by: admin.id,
      dispute_resolved_at: new Date().toISOString(),
      dispute_notes: input.notes,
      final_price: input.vendorPayoutAmount,
      platform_fee_amount: booking.quoted_price - input.vendorPayoutAmount - input.customerRefundAmount,
      vendor_payout_amount: input.vendorPayoutAmount,
    })
    .eq("id", input.bookingId);

  if (updateError) {
    return { success: false, error: "Failed to resolve dispute" };
  }

  // Create refund if applicable
  if (input.customerRefundAmount > 0) {
    await supabase.from("refunds").insert({
      booking_id: input.bookingId,
      customer_id: booking.customer_id,
      original_amount: booking.quoted_price,
      refund_amount: input.customerRefundAmount,
      retained_amount: booking.quoted_price - input.customerRefundAmount,
      refund_reason: `Dispute resolution: ${input.resolution}. ${input.notes}`,
      status: "PENDING",
    });
  }

  // Log admin action
  const headersList = await headers();
  const actionResult = await logAdminAction({
    actionType: 'DISPUTE_RESOLVE',
    targetEntityType: 'DISPUTE',
    targetEntityId: input.bookingId,
    actionSummary: `Resolved dispute for "${booking.vendor?.business_name}" (${input.resolution}): ${input.notes.substring(0, 60)}`,
    metadata: {
      resolution: input.resolution,
      customerRefundAmount: input.customerRefundAmount,
      vendorPayoutAmount: input.vendorPayoutAmount,
      notes: input.notes,
      vendorName: booking.vendor?.business_name,
      customerName: booking.customer?.full_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  // Create detail record
  if (actionResult.success) {
    await supabase.from("dispute_resolution_details").insert({
      admin_action_id: actionResult.actionId,
      booking_id: input.bookingId,
      resolution_type: input.resolution,
      customer_refund_amount: input.customerRefundAmount,
      vendor_payout_amount: input.vendorPayoutAmount,
      admin_notes: input.notes,
    });
  }

  revalidatePath("/admin/disputes");
  revalidatePath("/admin/dashboard");

  return { success: true };
}
```

**Step 2: Commit**

```bash
git add src/app/(admin)/actions/resolve-dispute.ts
git commit -m "feat: add audit logging to dispute resolution with detail table"
```

---

## Work Package 3: Revenue Metrics API

**Dependencies:** WP1  
**Blocks:** WP4

### Task 3.1: Create admin metrics service

**Files:**
- Create: `src/services/admin-metrics.ts`

**Step 1: Write service**

```typescript
// src/services/admin-metrics.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface RevenueMetrics {
  totalGMV: number;
  totalPlatformFees: number;
  totalPayouts: number;
  netRevenue: number;
  monthlyRevenue: MonthlyRevenue[];
  bookingTrends: BookingTrend[];
}

interface MonthlyRevenue {
  month: string;
  gmv: number;
  fees: number;
  payouts: number;
}

interface BookingTrend {
  date: string;
  pending: number;
  accepted: number;
  paid: number;
  completed: number;
  cancelled: number;
}

export async function getRevenueMetrics(): Promise<RevenueMetrics> {
  const supabase = await createSupabaseServerClient();

  // Get all paid/completed bookings for revenue calc
  const { data: bookings } = await supabase
    .from("bookings")
    .select("quoted_price, final_price, platform_fee_amount, vendor_payout_amount, status, paid_at")
    .in("status", ["PAID", "COMPLETED"]);

  const bookingList = bookings ?? [];

  // Calculate totals
  const totalGMV = bookingList.reduce((sum, b) => sum + Number(b.quoted_price), 0);
  const totalPlatformFees = bookingList.reduce((sum, b) => sum + Number(b.platform_fee_amount ?? 0), 0);
  const totalPayouts = bookingList.reduce((sum, b) => sum + Number(b.vendor_payout_amount ?? 0), 0);

  // Calculate monthly revenue (last 12 months)
  const monthlyRevenue = calculateMonthlyRevenue(bookingList);

  // Calculate booking trends (last 30 days)
  const bookingTrends = calculateBookingTrends(bookingList);

  return {
    totalGMV,
    totalPlatformFees,
    totalPayouts,
    netRevenue: totalPlatformFees,
    monthlyRevenue,
    bookingTrends,
  };
}

function calculateMonthlyRevenue(bookings: any[]): MonthlyRevenue[] {
  const months = new Map<string, MonthlyRevenue>();
  
  // Initialize last 12 months
  for (let i = 0; i < 12; i++) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    const key = date.toISOString().slice(0, 7); // YYYY-MM
    months.set(key, { month: key, gmv: 0, fees: 0, payouts: 0 });
  }

  // Aggregate bookings
  bookings.forEach((booking) => {
    const month = booking.paid_at?.slice(0, 7);
    if (month && months.has(month)) {
      const current = months.get(month)!;
      current.gmv += Number(booking.quoted_price);
      current.fees += Number(booking.platform_fee_amount ?? 0);
      current.payouts += Number(booking.vendor_payout_amount ?? 0);
    }
  });

  return Array.from(months.values()).reverse();
}

function calculateBookingTrends(bookings: any[]): BookingTrend[] {
  const days = new Map<string, BookingTrend>();
  
  // Initialize last 30 days
  for (let i = 29; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10); // YYYY-MM-DD
    days.set(key, {
      date: key,
      pending: 0,
      accepted: 0,
      paid: 0,
      completed: 0,
      cancelled: 0,
    });
  }

  // Aggregate by status (using created_at for pending, paid_at for paid, etc.)
  // This is simplified - real implementation would track status changes
  
  return Array.from(days.values());
}
```

**Step 2: Commit**

```bash
git add src/services/admin-metrics.ts
git commit -m "feat: add admin revenue metrics service"
```

---

### Task 3.2: Create admin metrics API route

**Files:**
- Create: `src/app/api/admin/metrics/route.ts`

**Step 1: Write API route**

```typescript
// src/app/api/admin/metrics/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import { getRevenueMetrics } from "@/services/admin-metrics";

export async function GET() {
  try {
    await requireAdmin();
    
    const metrics = await getRevenueMetrics();
    
    return NextResponse.json(metrics);
  } catch (error) {
    console.error("Failed to fetch admin metrics:", error);
    return NextResponse.json(
      { error: "Unauthorized or internal error" },
      { status: 401 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/admin/metrics/route.ts
git commit -m "feat: add admin metrics API endpoint"
```

---

## Work Package 4: Revenue UI Components

**Dependencies:** WP3  
**Blocks:** None

### Task 4.1: Create revenue cards component

**Files:**
- Create: `src/features/admin/revenue-cards.tsx`

**Step 1: Write component**

```typescript
// src/features/admin/revenue-cards.tsx
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { TrendingUp, DollarSign, Percent, Wallet } from "lucide-react";

interface RevenueMetrics {
  totalGMV: number;
  totalPlatformFees: number;
  totalPayouts: number;
  netRevenue: number;
}

interface RevenueCardsProps {
  metrics: RevenueMetrics;
}

export function RevenueCards({ metrics }: RevenueCardsProps) {
  const cards = [
    {
      title: "Total GMV",
      value: formatCurrency(metrics.totalGMV),
      subtitle: "Gross Merchandise Value",
      icon: TrendingUp,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Platform Fees",
      value: formatCurrency(metrics.totalPlatformFees),
      subtitle: "12% of GMV",
      icon: Percent,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Vendor Payouts",
      value: formatCurrency(metrics.totalPayouts),
      subtitle: "Net to vendors",
      icon: Wallet,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      title: "Net Revenue",
      value: formatCurrency(metrics.netRevenue),
      subtitle: "Platform earnings",
      icon: DollarSign,
      color: "text-amber-600",
      bgColor: "bg-amber-50",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <div className={`${card.bgColor} ${card.color} rounded-full p-2`}>
              <card.icon className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{card.value}</div>
            <p className="text-xs text-muted-foreground">{card.subtitle}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add src/features/admin/revenue-cards.tsx
git commit -m "feat: add revenue cards component"
```

---

### Task 4.2: Create booking trends chart

**Files:**
- Create: `src/features/admin/booking-trends-chart.tsx`

**Step 1: Write component**

```typescript
// src/features/admin/booking-trends-chart.tsx
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BookingTrend {
  date: string;
  pending: number;
  accepted: number;
  paid: number;
  completed: number;
  cancelled: number;
}

interface BookingTrendsChartProps {
  trends: BookingTrend[];
}

export function BookingTrendsChart({ trends }: BookingTrendsChartProps) {
  // Simple bar chart visualization
  const maxValue = Math.max(
    ...trends.flatMap((t) => [t.pending, t.accepted, t.paid, t.completed, t.cancelled])
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking Trends (Last 30 Days)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Legend */}
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-yellow-400" />
              <span>Pending</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-blue-400" />
              <span>Accepted</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-green-400" />
              <span>Paid</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-purple-400" />
              <span>Completed</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <span>Cancelled</span>
            </div>
          </div>

          {/* Chart */}
          <div className="space-y-2">
            {trends.slice(-7).map((day) => (
              <div key={day.date} className="flex items-center gap-2">
                <span className="w-24 text-xs text-muted-foreground">
                  {new Date(day.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                </span>
                <div className="flex-1 flex gap-1">
                  {day.pending > 0 && (
                    <div
                      className="h-4 rounded bg-yellow-400"
                      style={{ width: `${(day.pending / maxValue) * 100}%` }}
                    />
                  )}
                  {day.accepted > 0 && (
                    <div
                      className="h-4 rounded bg-blue-400"
                      style={{ width: `${(day.accepted / maxValue) * 100}%` }}
                    />
                  )}
                  {day.paid > 0 && (
                    <div
                      className="h-4 rounded bg-green-400"
                      style={{ width: `${(day.paid / maxValue) * 100}%` }}
                    />
                  )}
                </div>
                <span className="w-8 text-xs text-right">
                  {day.pending + day.accepted + day.paid + day.completed + day.cancelled}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

**Step 2: Commit**

```bash
git add src/features/admin/booking-trends-chart.tsx
git commit -m "feat: add booking trends chart component"
```

---

## Work Package 5: Admin Actions API

**Dependencies:** WP1  
**Blocks:** WP6

### Task 5.1: Create admin actions API route

**Files:**
- Create: `src/app/api/admin/actions/route.ts`

**Step 1: Write API route**

```typescript
// src/app/api/admin/actions/route.ts
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import { getAdminActions } from "@/services/admin-audit";
import type { AdminActionFilters } from "@/services/admin-audit-types";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    
    const filters: AdminActionFilters = {
      actionType: searchParams.get("actionType") as any,
      adminId: searchParams.get("adminId") || undefined,
      targetEntityType: searchParams.get("targetEntityType") as any,
      targetEntityId: searchParams.get("targetEntityId") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      searchQuery: searchParams.get("searchQuery") || undefined,
    };

    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const result = await getAdminActions(filters, { page, limit });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch admin actions:", error);
    return NextResponse.json(
      { error: "Unauthorized or internal error" },
      { status: 401 }
    );
  }
}
```

**Step 2: Commit**

```bash
git add src/app/api/admin/actions/route.ts
git commit -m "feat: add admin actions API with filtering"
```

---

## Work Package 6: Enhanced Activity Log UI

**Dependencies:** WP5  
**Blocks:** None

### Task 6.1: Create activity log component

**Files:**
- Create: `src/features/admin/activity-log.tsx`

**Step 1: Write component**

```typescript
// src/features/admin/activity-log.tsx
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/utils";
import type { AdminAction, AdminActionType, AdminTargetType } from "@/services/admin-audit-types";

interface ActivityLogProps {
  actions: AdminAction[];
  total: number;
  page: number;
  totalPages: number;
  onFilterChange: (filters: {
    actionType?: AdminActionType;
    targetType?: AdminTargetType;
    searchQuery?: string;
  }) => void;
  onPageChange: (page: number) => void;
}

const actionTypeLabels: Record<string, string> = {
  VENDOR_SUSPEND: "Vendor Suspended",
  VENDOR_UNSUSPEND: "Vendor Unsuspended",
  VENDOR_VERIFY: "Vendor Verified",
  VENDOR_REJECT: "Vendor Rejected",
  PENALTY_WAIVE: "Penalty Waived",
  PENALTY_REINSTATE: "Penalty Reinstated",
  DISPUTE_RESOLVE: "Dispute Resolved",
  BOOKING_CANCEL: "Booking Cancelled",
  BOOKING_REFUND: "Booking Refunded",
};

const actionTypeColors: Record<string, string> = {
  VENDOR_SUSPEND: "bg-red-100 text-red-800",
  VENDOR_UNSUSPEND: "bg-green-100 text-green-800",
  VENDOR_VERIFY: "bg-blue-100 text-blue-800",
  PENALTY_WAIVE: "bg-amber-100 text-amber-800",
  DISPUTE_RESOLVE: "bg-purple-100 text-purple-800",
};

export function ActivityLog({
  actions,
  total,
  page,
  totalPages,
  onFilterChange,
  onPageChange,
}: ActivityLogProps) {
  const [actionType, setActionType] = useState<string>("");
  const [targetType, setTargetType] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const handleFilter = () => {
    onFilterChange({
      actionType: actionType as AdminActionType || undefined,
      targetType: targetType as AdminTargetType || undefined,
      searchQuery: searchQuery || undefined,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admin Activity Log</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <Select value={actionType} onValueChange={setActionType}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Action Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Actions</SelectItem>
              {Object.entries(actionTypeLabels).map(([type, label]) => (
                <SelectItem key={type} value={type}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={targetType} onValueChange={setTargetType}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Target Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Targets</SelectItem>
              <SelectItem value="VENDOR">Vendor</SelectItem>
              <SelectItem value="BOOKING">Booking</SelectItem>
              <SelectItem value="PENALTY">Penalty</SelectItem>
              <SelectItem value="DISPUTE">Dispute</SelectItem>
            </SelectContent>
          </Select>

          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-[250px]"
          />

          <Button onClick={handleFilter}>Filter</Button>
        </div>

        {/* Activity List */}
        <div className="space-y-2">
          {actions.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No activity found</p>
          ) : (
            actions.map((action) => (
              <div
                key={action.id}
                className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <Badge
                  className={actionTypeColors[action.actionType] || "bg-gray-100"}
                  variant="secondary"
                >
                  {actionTypeLabels[action.actionType] || action.actionType}
                </Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{action.actionSummary}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDateTime(action.createdAt)} · {action.targetEntityType}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {actions.length} of {total} actions
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
```

**Step 2: Commit**

```bash
git add src/features/admin/activity-log.tsx
git commit -m "feat: add activity log component with filtering"
```

---

## Work Package 7: Penalty Management UI

**Dependencies:** WP2  
**Blocks:** None

### Task 7.1: Create penalties table component

**Files:**
- Create: `src/features/admin/penalties-table.tsx`

**Step 1: Write component**

```typescript
// src/features/admin/penalties-table.tsx
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { PenaltyWithDetails } from "@/services/admin-types";

interface PenaltiesTableProps {
  penalties: PenaltyWithDetails[];
  onWaive: (penaltyId: string, reason: string) => Promise<void>;
}

export function PenaltiesTable({ penalties, onWaive }: PenaltiesTableProps) {
  const [selectedPenalty, setSelectedPenalty] = useState<PenaltyWithDetails | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleWaive = async () => {
    if (!selectedPenalty || !waiveReason.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onWaive(selectedPenalty.id, waiveReason);
      setSelectedPenalty(null);
      setWaiveReason("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      OUTSTANDING: "bg-red-100 text-red-800",
      PARTIALLY_RECOVERED: "bg-amber-100 text-amber-800",
      RECOVERED: "bg-green-100 text-green-800",
      WAIVED: "bg-gray-100 text-gray-800",
    };
    return colors[status] || "bg-gray-100";
  };

  const outstandingPenalties = penalties.filter((p) => p.status === "OUTSTANDING");

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Outstanding Penalties ({outstandingPenalties.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {outstandingPenalties.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No outstanding penalties
              </p>
            ) : (
              outstandingPenalties.map((penalty) => (
                <div
                  key={penalty.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">{penalty.vendorName}</p>
                    <p className="text-sm text-muted-foreground">
                      {penalty.bookingDetails}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Created {formatDate(penalty.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-bold">{formatCurrency(penalty.amount)}</p>
                      <Badge className={getStatusBadge(penalty.status)} variant="secondary">
                        {penalty.status}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedPenalty(penalty)}
                    >
                      Waive
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Waive Modal */}
      <Dialog open={!!selectedPenalty} onOpenChange={() => setSelectedPenalty(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Waive Penalty</DialogTitle>
            <DialogDescription>
              You are about to waive a penalty of{" "}
              {selectedPenalty && formatCurrency(selectedPenalty.amount)} for{" "}
              {selectedPenalty?.vendorName}. This action will be logged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Reason for Waiver</label>
              <Textarea
                placeholder="Explain why this penalty is being waived..."
                value={waiveReason}
                onChange={(e) => setWaiveReason(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedPenalty(null)}>
                Cancel
              </Button>
              <Button
                onClick={handleWaive}
                disabled={!waiveReason.trim() || isSubmitting}
              >
                {isSubmitting ? "Waiving..." : "Confirm Waiver"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
```

**Step 2: Commit**

```bash
git add src/features/admin/penalties-table.tsx
git commit -m "feat: add penalties table with waive modal"
```

---

## Work Package 8: Update Admin Dashboard

**Dependencies:** WP4, WP6  
**Blocks:** None

### Task 8.1: Update admin dashboard page

**Files:**
- Modify: `src/app/admin/dashboard/page.tsx`

**Step 1: Update imports and component**

```typescript
// src/app/admin/dashboard/page.tsx
import { AdminMetricsCards } from "@/features/admin/admin-metrics-cards";
import { BookingsTable } from "@/features/admin/bookings-table";
import { RecentActivity } from "@/features/admin/recent-activity";
import { VendorsManagement } from "@/features/admin/vendors-management";
import { RevenueCards } from "@/features/admin/revenue-cards";
import { BookingTrendsChart } from "@/features/admin/booking-trends-chart";
import { ActivityLog } from "@/features/admin/activity-log";
import {
  getAdminMetrics,
  getBookingsWithDetails,
  getAdminActions,
  getVendorsForAdmin,
} from "@/services/admin";
import { getRevenueMetrics } from "@/services/admin-metrics";
import { requireAdmin } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { redirect } from "next/navigation";

export default async function AdminDashboardPage() {
  try {
    await requireAdmin();
  } catch {
    redirect("/unauthorized");
  }

  // Fetch all admin data
  const [metrics, bookings, actions, vendors, revenue] = await Promise.all([
    getAdminMetrics(),
    getBookingsWithDetails(),
    getAdminActions({}, { page: 1, limit: 10 }),
    getVendorsForAdmin(),
    getRevenueMetrics(),
  ]);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
          Admin Dashboard
        </h1>
        <p className="text-sm text-zinc-600">
          Platform overview, dispute management, and vendor operations
        </p>
      </div>

      {/* Revenue Metrics */}
      <RevenueCards metrics={revenue} />

      {/* Booking Trends */}
      <BookingTrendsChart trends={revenue.bookingTrends} />

      {/* Original Metrics Cards */}
      <AdminMetricsCards metrics={metrics} />

      {/* Tabs for different sections */}
      <Tabs defaultValue="bookings" className="space-y-4">
        <TabsList>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
          <TabsTrigger value="activity">Activity Log</TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="space-y-4">
          <BookingsTable bookings={bookings} />
        </TabsContent>

        <TabsContent value="vendors" className="space-y-4">
          <VendorsManagement vendors={vendors} />
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <ActivityLog
            actions={actions.actions}
            total={actions.total}
            page={actions.page}
            totalPages={actions.totalPages}
            onFilterChange={() => {}}
            onPageChange={() => {}}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
```

**Step 2: Commit**

```bash
git add src/app/admin/dashboard/page.tsx
git commit -m "feat: integrate revenue metrics and activity log into dashboard"
```

---

## Summary

**Total Work Packages:** 8  
**Total Tasks:** 12  
**New Files:** 11  
**Modified Files:** 5

### Work Package Dependencies

```
WP1 (Audit Infrastructure)
  ├── WP2 (Enhance Actions)
  ├── WP3 (Revenue API)
  └── WP5 (Actions API)

WP3 (Revenue API)
  └── WP4 (Revenue UI)

WP2 (Enhance Actions)
  └── WP7 (Penalty UI)

WP4 + WP6
  └── WP8 (Dashboard)
```

### Parallel Execution Groups

**Group A (Can run in parallel after WP1):**
- WP2, WP3, WP5

**Group B (After Group A):**
- WP4 (needs WP3)
- WP6 (needs WP5)
- WP7 (needs WP2)

**Group C (After Group B):**
- WP8 (needs WP4, WP6)

---

*Plan created: 2026-02-22*
