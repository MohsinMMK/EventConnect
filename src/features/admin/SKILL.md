# Admin Operations Skill

## Overview
Admin features for EventConnect marketplace operations including dispute resolution, vendor management, and audit trails.

## Components

### AdminDashboard
- Operational metrics cards
- Recent activity feed
- Quick action buttons
- Filterable/sortable bookings table

### DisputeWorkbench
- List of disputed bookings
- Dispute detail view with messages
- Resolution actions
- Audit trail for resolutions

### AuditLogViewer
- Display admin actions log
- Filter by action type, admin, date
- Export capability

## Actions

### resolve-dispute.ts
Resolve disputes between customers and vendors with refund processing.

### suspend-vendor.ts
Suspend/unsuspend vendors with reason logging.

### waive-penalty.ts
Waive vendor penalties with audit trail.

## Domain Types

```typescript
// Additional types needed for admin operations
interface DisputeEntity {
  id: string;
  bookingId: string;
  customerId: string;
  vendorId: string;
  customerComplaint: string;
  vendorResponse?: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED";
  resolution?: "CUSTOMER_FAVOR" | "VENDOR_FAVOR" | "SPLIT";
  refundAmount?: number;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

interface AdminActionEntity {
  id: string;
  adminId: string;
  actionType: "DISPUTE_RESOLUTION" | "VENDOR_SUSPENSION" | "PENALTY_WAIVER" | "VENDOR_VERIFICATION";
  targetEntityType: "BOOKING" | "VENDOR" | "PENALTY";
  targetEntityId: string;
  reason: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
```

## Database Schema Additions

```sql
-- Admin actions audit log
create table if not exists public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.users(id) on delete cascade,
  action_type text not null,
  target_entity_type text not null,
  target_entity_id uuid not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Disputes table
create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.users(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  customer_complaint text not null,
  vendor_response text,
  status text not null default 'OPEN',
  resolution text,
  refund_amount numeric(12,2),
  resolved_at timestamptz,
  resolved_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```
