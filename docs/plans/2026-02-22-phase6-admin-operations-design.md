# Phase 6: Admin Operations - Design Document

**Date:** 2026-02-22  
**Phase:** 6 of 10  
**Status:** Design Approved  
**Approach:** Hybrid Audit Trail (Option C)

---

## Overview

Transform static admin screens into fully operational tooling with controlled workflows for disputes, penalty waivers, and vendor suspensions — all with immutable audit trails.

---

## Requirements Coverage

| Requirement | Description | Solution |
|-------------|-------------|----------|
| **ADMN-01** | Platform-wide metrics dashboard | Revenue cards + booking trends API |
| **ADMN-02** | Dispute resolution workflow | Dispute detail page with evidence viewer + resolution form |
| **ADMN-03** | Penalty waiver with reason | Penalties management table + waive modal |
| **ADMN-04** | Vendor suspension with reason | Suspend modal with mandatory reason capture |
| **ADMN-05** | Immutable audit trail | `admin_actions` table + type-specific detail tables |

---

## Database Schema

### Core Audit Table

```sql
create type admin_action_type as enum (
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

create type admin_target_type as enum (
  'VENDOR',
  'BOOKING',
  'PENALTY',
  'DISPUTE',
  'USER'
);

create table admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references users(id) on delete set null,
  action_type admin_action_type not null,
  target_entity_type admin_target_type not null,
  target_entity_id uuid not null,
  action_summary text not null, -- e.g., "Suspended vendor ABC Ltd for policy violation"
  metadata jsonb not null default '{}', -- { reason, previous_state, new_state, amounts }
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Indexes for common queries
create index idx_admin_actions_admin_id on admin_actions(admin_id);
create index idx_admin_actions_target on admin_actions(target_entity_type, target_entity_id);
create index idx_admin_actions_created_at on admin_actions(created_at desc);
create index idx_admin_actions_type on admin_actions(action_type);

-- RLS: Only admins can view admin actions
alter table admin_actions enable row level security;

create policy "admins_view_actions" on admin_actions
for select using (
  exists (
    select 1 from public.users where id = auth.uid() and role = 'ADMIN'
  )
);
```

### Type-Specific Detail Tables

```sql
-- Dispute resolution details (for complex financial decisions)
create table dispute_resolution_details (
  id uuid primary key default gen_random_uuid(),
  admin_action_id uuid not null references admin_actions(id) on delete cascade,
  booking_id uuid not null references bookings(id),
  resolution_type text not null, -- 'CUSTOMER_WINS', 'VENDOR_WINS', 'SPLIT'
  customer_refund_amount numeric(12,2) not null default 0,
  vendor_payout_amount numeric(12,2) not null default 0,
  admin_notes text,
  created_at timestamptz not null default now()
);

-- Penalty waiver details (for financial tracking)
create table penalty_waiver_details (
  id uuid primary key default gen_random_uuid(),
  admin_action_id uuid not null references admin_actions(id) on delete cascade,
  penalty_id uuid not null references penalties(id),
  waived_amount numeric(12,2) not null,
  remaining_amount numeric(12,2) not null,
  waiver_reason text not null,
  created_at timestamptz not null default now()
);
```

---

## Service Layer Design

### Core Audit Service (`src/services/admin-audit.ts`)

```typescript
interface LogAdminActionInput {
  actionType: AdminActionType;
  targetEntityType: AdminTargetType;
  targetEntityId: string;
  actionSummary: string;
  metadata?: Record<string, unknown>;
}

interface LogAdminActionResult {
  actionId: string;
  createdAt: string;
}

// Core logging function
export async function logAdminAction(
  input: LogAdminActionInput
): Promise<Result<LogAdminActionResult>>;

// Query functions
export async function getAdminActions(
  filters?: AdminActionFilters,
  pagination?: PaginationParams
): Promise<PaginatedResult<AdminActionWithAdmin>>;

export async function getActionsForTarget(
  targetType: AdminTargetType,
  targetId: string
): Promise<AdminAction[]>;

// Export functionality
export async function exportAdminActionsToCSV(
  filters: AdminActionFilters
): Promise<string>;
```

### Enhanced Admin Actions

All existing admin actions enhanced with audit logging:

```typescript
// suspend-vendor.ts
export async function suspendVendor(
  vendorId: string, 
  reason: string
): Promise<Result<void>> {
  // 1. Verify admin
  // 2. Update vendor status
  // 3. Log admin action
  await logAdminAction({
    actionType: 'VENDOR_SUSPEND',
    targetEntityType: 'VENDOR',
    targetEntityId: vendorId,
    actionSummary: `Suspended vendor for: ${reason.substring(0, 100)}`,
    metadata: { reason, previousState: 'ACTIVE', newState: 'SUSPENDED' }
  });
}
```

---

## API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/admin/actions` | GET | List admin actions (paginated, filterable) |
| `/api/admin/actions/export` | GET | Export actions to CSV |
| `/api/admin/metrics` | GET | Revenue and platform metrics |
| `/api/admin/penalties` | GET | List penalties with filters |
| `/api/disputes/[id]/resolve` | POST | Resolve dispute with audit |

### Query Parameters for `/api/admin/actions`

```typescript
interface AdminActionFilters {
  actionType?: AdminActionType;
  adminId?: string;
  targetEntityType?: AdminTargetType;
  targetEntityId?: string;
  dateFrom?: string; // ISO date
  dateTo?: string;   // ISO date
  searchQuery?: string;
}
```

---

## UI Components

### 1. RevenueMetricsCards
```typescript
interface RevenueMetricsCardsProps {
  metrics: {
    totalGMV: number;
    monthlyRevenue: number;
    platformFeesCollected: number;
    totalPayouts: number;
    bookingTrend: { month: string; count: number }[];
  };
}
```

### 2. DisputeResolutionWorkflow
```typescript
interface DisputeResolutionWorkflowProps {
  dispute: DisputeWithDetails;
  onResolve: (resolution: DisputeResolutionInput) => Promise<void>;
}

interface DisputeResolutionInput {
  resolutionType: 'CUSTOMER_WINS' | 'VENDOR_WINS' | 'SPLIT';
  customerRefundAmount: number;
  vendorPayoutAmount: number;
  notes: string;
}
```

### 3. ActivityLog
```typescript
interface ActivityLogProps {
  actions: AdminActionWithDetails[];
  filters: AdminActionFilters;
  onFilterChange: (filters: AdminActionFilters) => void;
  onExport: () => void;
}
```

### 4. PenaltyManagementTable
```typescript
interface PenaltyManagementTableProps {
  penalties: PenaltyWithDetails[];
  onWaive: (penaltyId: string, reason: string) => Promise<void>;
}
```

### 5. SuspendVendorModal
```typescript
interface SuspendVendorModalProps {
  vendor: VendorSummary;
  isOpen: boolean;
  onClose: () => void;
  onSuspend: (vendorId: string, reason: string) => Promise<void>;
}
```

---

## Data Flow

### Admin Action Flow
```
1. Admin performs action (e.g., suspend vendor)
   ↓
2. Server action validates admin role
   ↓
3. Execute business logic (update vendor status)
   ↓
4. Log admin action to admin_actions table
   ↓
5. If applicable, create type-specific detail record
   ↓
6. Return result to UI
   ↓
7. Activity log updates (optimistic or refetch)
```

### Dispute Resolution Flow
```
1. Admin views dispute detail page
   ↓
2. Reviews evidence (messages, booking history)
   ↓
3. Fills resolution form (type, amounts, notes)
   ↓
4. Submits resolution
   ↓
5. Server action:
   - Updates booking status
   - Creates refund/payout records
   - Logs admin action
   - Creates dispute_resolution_details record
   ↓
6. Redirects to disputes list with success message
```

---

## Error Handling

| Error | Handling |
|-------|----------|
| Unauthorized | 403 response, redirect to /unauthorized |
| Invalid target | 404 response, display error toast |
| Database error | 500 response, log to error tracking |
| Audit log failure | Action succeeds but error logged to Sentry |

---

## Testing Strategy

### Unit Tests
- Audit logging service
- Filter/query functions
- CSV export

### Integration Tests
- End-to-end admin action flow
- Dispute resolution with financial calculations
- Activity log filtering

### E2E Tests
- Admin logs in, suspends vendor, views activity log
- Admin resolves dispute, verifies audit trail
- Export audit trail to CSV

---

## Security Considerations

1. **Role Verification**: All admin endpoints use `requireAdmin()`
2. **Input Validation**: Zod schemas for all inputs
3. **SQL Injection**: Parameterized queries only
4. **Audit Immutability**: No UPDATE/DELETE on admin_actions table
5. **IP Logging**: Capture admin IP for sensitive actions
6. **Reason Capture**: Mandatory for suspension, waiver, resolution

---

## Implementation Phases

### Phase 6.1: Audit Infrastructure
- Create migration
- Build `admin-audit.ts` service
- Add logging to existing actions

### Phase 6.2: Revenue Metrics
- Revenue aggregation queries
- Metrics API endpoint
- Revenue cards UI

### Phase 6.3: Dispute Workflow
- Dispute detail page enhancement
- Resolution form
- Evidence viewer

### Phase 6.4: Penalty Management
- Penalties table UI
- Waive modal

### Phase 6.5: Activity Log
- Enhanced activity log
- Filtering
- Export

---

## Success Criteria

- [ ] Admin can view revenue metrics on dashboard
- [ ] Admin can view booking trends over time
- [ ] Admin can view dispute details with evidence
- [ ] Admin can resolve disputes with structured workflow
- [ ] Admin can waive penalties with reason capture
- [ ] Admin can suspend/unsuspend vendors with reason
- [ ] Every admin action logged to `admin_actions` table
- [ ] Activity log shows real admin actions with filtering
- [ ] All admin actions require ADMIN role authentication

---

*Design approved: 2026-02-22*
