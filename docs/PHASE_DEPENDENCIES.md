# EventConnect Phase Dependencies

**Visual and textual dependency map for all 10 implementation phases.**

> Last updated: February 22, 2026
> Version: 1.1.0

---

## Table of Contents

1. [Dependency Overview](#dependency-overview)
2. [Visual Dependency Map](#visual-dependency-map)
3. [Detailed Dependency Matrix](#detailed-dependency-matrix)
4. [Interface Contracts](#interface-contracts)
5. [Dependency Management Rules](#dependency-management-rules)

---

## Dependency Overview

### Dependency Types

| Type | Symbol | Description |
|------|--------|-------------|
| **Hard** | `───▶` | Cannot start until dependency completes |
| **Soft** | `- -▶` | Can start in parallel, needs coordination |
| **Data** | `═══▶` | Depends on data/schema from other phase |
| **Review** | `─ ─▶` | Requires design review from dependent phase |

### Dependency Summary

```
Phase 1 (Data) ✅ COMPLETED
├── Hard ──▶ Phase 2 (Booking) ✅ SATISFIED
├── Hard ──▶ Phase 3 (Auth) ✅ SATISFIED
├── Hard ──▶ Phase 5 (Messaging)
├── Hard ──▶ Phase 6 (Admin)
├── Data ═══▶ Phase 4 (Payments)
└── Data ═══▶ Phase 7-10 (Non-functional)

Phase 2 (Booking) ✅ COMPLETED
├── Hard ──▶ Phase 4 (Payments) ✅ SATISFIED
├── Soft - -▶ Phase 5 (Messaging)
└── Hard ──▶ Phase 6 (Admin - disputes)

Phase 3 (Auth) ✅ COMPLETED
├── Hard ──▶ Phase 4 (Payments) ✅ SATISFIED
├── Hard ──▶ Phase 5 (Messaging) ✅ SATISFIED
└── Hard ──▶ Phase 6 (Admin) ✅ SATISFIED

Phase 4 (Payments)
└── Hard ──▶ Phase 6 (Admin - dispute resolution)

Phase 7-9 (Quality, Performance, Observability)
└── Hard ──▶ All functional phases (1-6)

Phase 10 (Growth)
└── Soft - -▶ Phase 9 (Launch stability)
```

---

## Visual Dependency Map

### Full Dependency Graph

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           PHASE DEPENDENCY GRAPH                                 │
└─────────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────────┐
                              │   PHASE 1       │
                              │  Data Layer     │
                              │   (Foundation)  │
                              └────────┬────────┘
                                       │
              ┌────────────────────────┼────────────────────────┐
              │           │            │            │           │
              ▼           ▼            ▼            ▼           ▼
       ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
       │  PHASE 2 │ │  PHASE 3 │ │  PHASE 5 │ │  PHASE 6 │ │ PHASE    │
       │  Booking │ │   Auth   │ │ Messaging│ │   Admin  │ │ 7-10     │
       │  Engine  │ │   RBAC   │ │ Realtime │ │  Disputes│ │ (Base)   │
       └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └──────────┘
            │            │            │            │
            │            │            │            │
            └────────────┴─────┬──────┴────────────┘
                               │
                               ▼
                        ┌──────────┐
                        │  PHASE 4 │
                        │ Payments │
                        │  Ledger  │
                        │ Refunds  │
                        └────┬─────┘
                             │
                             │ (Dispute payments)
                             ▼
                        ┌──────────┐
                        │  PHASE 6 │
                        │ (Dispute │
                        │  Admin)  │
                        └──────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                        NON-FUNCTIONAL DEPENDENCIES                               │
└─────────────────────────────────────────────────────────────────────────────────┘

       ┌──────────┐     ┌──────────┐     ┌──────────┐
       │  PHASE 7 │────▶│  PHASE 8 │────▶│  PHASE 9 │
       │ Quality  │     │Performance│    │Observ-   │
       │  Tests   │     │   SEO    │     │ ability │
       │   CI/CD  │     │    A11y  │     │ Analytics│
       └──────────┘     └──────────┘     └────┬─────┘
            ▲          ▲          ▲          │
            │          │          │          │
            └──────────┴──────────┴──────────┘
                         │
       Depends on ALL functional phases (1-6)

       ┌──────────┐
       │  PHASE 10│
       │  Growth  │
       │  Loop    │
       └────┬─────┘
            │
            │ (Soft dependency)
            ▼
       ┌──────────┐
       │  PHASE 9 │
       │  Launch  │
       └──────────┘
```

### Critical Path Highlight

```
┌────────────────────────────────────────────────────────────────┐
│                     CRITICAL PATH                               │
│    (Determines minimum time to launch)                        │
└────────────────────────────────────────────────────────────────┘

Phase 1 ──────▶ Phase 2 ──────▶ Phase 4 ──────▶ Phase 7 ──────▶ Phase 9
(Data)          (Booking)       (Payments)      (Quality)       (Launch)
   │                │                │                │              │
   │ 3 weeks        │ 2 weeks        │ 3 weeks        │ 2 weeks      │ 2 weeks
   │                │                │                │              │
   ▼                ▼                ▼                ▼              ▼
Foundation      Core State       Financial        Verification    Go Live
                Machine          Transaction      & Hardening

Total Critical Path: 12 weeks
With 2-week buffer: 14 weeks
```

### Dependency by Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      DATA FLOW DEPENDENCIES                                  │
└─────────────────────────────────────────────────────────────────────────────┘

Database Schema (Phase 1)
    │
    ├──▶ bookings table ────▶ Phase 2 (State machine)
    │                            │
    │                            ├──▶ Status triggers ────▶ Phase 4 (Payments)
    │                            │                              │
    │                            │                              ├──▶ Ledger entries
    │                            │                              ├──▶ Payouts
    │                            │                              └──▶ Refunds
    │                            │
    │                            └──▶ Status changes ─────▶ Phase 5 (Realtime)
    │                                                           │
    │                                                           └──▶ Message notifications
    │
    ├──▶ users table ─────────▶ Phase 3 (Auth)
    │                            │
    │                            ├──▶ RBAC checks ────────▶ All Phases
    │                            └──▶ Session context ────▶ All Phases
    │
    ├──▶ messages table ──────▶ Phase 5 (Messaging)
    │                            │
    │                            └──▶ Privacy controls ───▶ Phase 3 (Auth)
    │
    └──▶ disputes table ──────▶ Phase 6 (Admin)
                                   │
                                   └──▶ Refund workflow ───▶ Phase 4 (Payments)
```

---

## Detailed Dependency Matrix

### Phase 1: Real Data Layer

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| None | - | Foundation phase | - |

**Blocks**:

| Phase | Type | What They Need |
|-------|------|----------------|
| Phase 2 (Booking) | Hard | `bookings` table, `bookingService` |
| Phase 3 (Auth) | Hard | `users` table, auth integration |
| Phase 4 (Payments) | Data | `bookings` schema with payment fields |
| Phase 5 (Messaging) | Hard | `messages` table, realtime setup |
| Phase 6 (Admin) | Hard | All tables for operational views |
| Phase 7-10 | Data | Complete schema for testing/optimization |

**Integration Points**:
- `src/lib/supabase/types.ts` - Database types
- `src/lib/supabase/repository.ts` - Repository pattern
- `src/services/*.ts` - Service layer interfaces

---

### Phase 2: Booking Engine

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 1 (Data) | Hard | Needs bookings table and repository | `BookingService` |

**Blocks**:

| Phase | Type | What They Need |
|-------|------|----------------|
| Phase 4 (Payments) | Hard | `PAID` status transition, booking validation | `BookingStateMachine` |
| Phase 5 (Messaging) | Soft | Status change events for notifications | Booking status channel |
| Phase 6 (Admin) | Hard | `DISPUTED` status, escalation workflow | Admin override methods |

**Integration Points**:
- `src/services/booking-state-machine.ts` - State transitions
- `src/services/bookings.ts` - `transitionStatus()` method
- Database triggers for status changes

---

### Phase 3: Authentication ✅ COMPLETED (February 22, 2026)

| Dependency On | Type | Reason | Interface | Status |
|--------------|------|--------|-----------|--------|
| Phase 1 (Data) | Hard | Needs users table | `UserProfile` | ✅ Satisfied |

**Blocks**:

| Phase | Type | What They Need | Status |
|-------|------|----------------|--------|
| Phase 2 (Booking) | Soft | User context for booking actions | ✅ Delivered (`requireCustomer()`, `requireVendor()`) |
| Phase 4 (Payments) | Hard | Authenticated user for Stripe Connect | ✅ Delivered (auth session + vendor profile lookup) |
| Phase 5 (Messaging) | Hard | Sender identity, contact reveal | ✅ Delivered (auth guards) |
| Phase 6 (Admin) | Hard | Admin role verification | ✅ Delivered (`requireAdmin()` + middleware RBAC) |

**What Was Delivered**:
- Middleware route protection with exact `/` match (fixes RBAC bypass)
- `requireCustomer()`, `requireVendor()`, `requireAdmin()` auth guards
- Role-based post-login redirect (VENDOR/CUSTOMER/ADMIN)
- Auth callback route for email confirmation and password reset
- Vendor onboarding enforcement (KYC upload, Stripe Connect with real email)
- Suspended vendor booking rejection
- Sign out button in AppHeader

**Integration Points**:
- `src/middleware.ts` - Route protection (fixed: exact `/` match)
- `src/app/auth/callback/route.ts` - Auth code exchange
- `src/lib/supabase/server.ts` - `requireAuth()`, `requireCustomer()`, `requireVendor()`, `requireAdmin()`
- Server actions - `createSupabaseServerClient()`

---

### Phase 4: Payments

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 2 (Booking) | Hard | `ACCEPTED` → `PAID` transition | `BookingStateMachine` |
| Phase 3 (Auth) | Hard | Authenticated customer, vendor Stripe accounts | `UserProfile.role` |

**Blocks**:

| Phase | Type | What They Need |
|-------|------|----------------|
| Phase 6 (Admin) | Hard | Refund processing for disputes | `processRefund()` |

**Integration Points**:
- `src/services/payments.ts` - Payment orchestration
- `src/services/ledger.ts` - Financial records
- `src/services/stripe.ts` - Stripe Connect
- Webhook handlers - `booking.status = 'PAID'` trigger

---

### Phase 5: Realtime Messaging

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 1 (Data) | Hard | `messages` table | Message schema |
| Phase 2 (Booking) | Soft | Booking status for contact reveal | `booking.status` |
| Phase 3 (Auth) | Hard | Sender identity | Auth session |

**Blocks**:
- None (end-user feature)

**Integration Points**:
- `src/features/bookings/use-booking-realtime.ts` - Realtime hook
- `src/lib/supabase/client.ts` - Channel management
- Phase 4 - `PAID` status → contact reveal

---

### Phase 6: Admin Operations

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 1 (Data) | Hard | All tables for operational views | Repository layer |
| Phase 2 (Booking) | Hard | Dispute escalation, status override | `adminOverrideStatus()` |
| Phase 3 (Auth) | Hard | Admin role verification | RBAC checks |
| Phase 4 (Payments) | Hard | Refund processing | `RefundService` |

**Blocks**:
- None (end-user feature)

**Integration Points**:
- `src/app/(admin)/actions/*.ts` - Admin server actions
- `src/services/bookings.ts` - Admin override methods
- Audit trail logging

---

### Phase 7: Quality Engineering

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 1-6 (All functional) | Hard | Need complete feature set to test | All services |

**Blocks**:
- None (enables other phases)

**Integration Points**:
- Test suites for cross-phase workflows
- CI/CD pipeline
- Mock data for testing

---

### Phase 8: Performance

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 1-6 (All functional) | Hard | Need complete UI to optimize | All routes |

**Blocks**:
- None (enables other phases)

**Integration Points**:
- Route-level code splitting
- Image optimization
- Query caching

---

### Phase 9: Observability

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 7 (Quality) | Hard | CI pipeline for deployment | Build artifacts |
| Phase 1-6 (Functional) | Hard | Real metrics from real traffic | All services |

**Blocks**:
- Phase 10 (Growth) - Needs baseline metrics

**Integration Points**:
- Logging infrastructure
- Metrics collection
- Alerting rules

---

### Phase 10: Growth Loop

| Dependency On | Type | Reason | Interface |
|--------------|------|--------|-----------|
| Phase 9 (Observability) | Soft | Needs baseline metrics for A/B testing | Analytics |
| Phase 1-6 (Core) | Hard | Needs stable foundation | All services |

**Blocks**:
- None (post-launch)

**Integration Points**:
- Analytics events
- Feature flags
- Recommendation engine

---

## Interface Contracts

### Cross-Phase Service Interfaces

```typescript
// ========================================
// Phase 1 → All Phases: Repository Layer
// ========================================

// src/lib/supabase/repository.ts
export interface Repository<T, CreateInput, UpdateInput> {
  findById(id: string): Promise<Result<T>>;
  findMany(filters: Record<string, unknown>): Promise<Result<T[]>>;
  create(data: CreateInput): Promise<Result<T>>;
  update(id: string, data: UpdateInput): Promise<Result<T>>;
}

// ========================================
// Phase 2 → Phase 4: Booking State Machine
// ========================================

// src/services/booking-state-machine.ts
export interface TransitionContext {
  bookingId: string;
  actorId: string;
  actorRole: "CUSTOMER" | "VENDOR" | "ADMIN" | "SYSTEM";
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export class BookingStateMachine {
  static validateTransition(
    currentStatus: BookingStatus,
    targetStatus: BookingStatus,
    context: TransitionContext
  ): TransitionResult;
  
  static getAllowedTransitions(currentStatus: BookingStatus): BookingStatus[];
}

// ========================================
// Phase 2 → Phase 4: Booking Service
// ========================================

// src/services/bookings.ts
export interface BookingService {
  // Phase 2 core
  create(input: CreateBookingInput): Promise<Result<BookingEntity>>;
  transitionStatus(
    id: string, 
    targetStatus: BookingStatus,
    context: TransitionContext
  ): Promise<Result<BookingEntity>>;
  
  // Phase 4 integration
  markPaid(id: string, paymentIntentId: string): Promise<Result<BookingEntity>>;
  processRefund(id: string, reason: string): Promise<Result<BookingEntity>>;
  
  // Phase 6 integration
  escalateToDispute(id: string, reason: string): Promise<Result<BookingEntity>>;
  adminOverrideStatus(
    id: string, 
    targetStatus: BookingStatus, 
    reason: string
  ): Promise<Result<BookingEntity>>;
}

// ========================================
// Phase 3 → All Phases: Auth Context
// ========================================

// src/types/domain.ts
export interface UserContext {
  id: string;
  email: string;
  role: "CUSTOMER" | "VENDOR" | "ADMIN";
  isAuthenticated: boolean;
  isOnboardingComplete?: boolean;
}

// Server action auth check pattern
export async function requireAuth(
  requiredRole?: UserContext["role"]
): Promise<UserContext>;

// ========================================
// Phase 4 → Phase 6: Payment & Refund
// ========================================

// src/services/payments.ts
export interface PaymentService {
  createPaymentIntent(
    bookingId: string, 
    amount: number
  ): Promise<Result<PaymentIntent>>;
  
  processRefund(
    bookingId: string,
    amount: number,
    reason: string
  ): Promise<Result<Refund>>;
  
  calculateVendorPayout(booking: BookingEntity): PayoutCalculation;
}

// src/services/ledger.ts
export interface LedgerService {
  recordTransaction(entry: LedgerEntry): Promise<Result<void>>;
  getBalance(userId: string): Promise<Result<number>>;
}
```

---

## Dependency Management Rules

### Rule 1: No Circular Dependencies

```
❌ NOT ALLOWED:
Phase A ──▶ Phase B ──▶ Phase A

✅ ALLOWED:
Phase A ──▶ Phase B
     └──▶ Shared Interface
```

### Rule 2: Interface Ownership

```
Interface Owner          │ Consumers
─────────────────────────┼─────────────────────
Phase 1 (Data)           │ All phases
Phase 2 (Booking)        │ Phase 4, 5, 6
Phase 3 (Auth)           │ All phases
Phase 4 (Payments)       │ Phase 6
```

### Rule 3: Breaking Change Protocol

```
1. Owner announces change in #dev-dependency-updates
2. Consumers update within 48 hours
3. Breaking change merged with migration guide
4. Post-merge support for 1 week
```

### Rule 4: Feature Flag for Cross-Phase Features

```typescript
// src/lib/feature-flags.ts
export const featureFlags = {
  // Phase 4 feature, consumed by Phase 6
  paymentDisputes: process.env.ENABLE_PAYMENT_DISPUTES === "true",
  
  // Phase 5 feature, consumed by Phase 2
  realtimeBookingUpdates: process.env.ENABLE_REALTIME === "true",
};
```

---

## Document Maintenance

- **Update this document** when:
  - New dependencies discovered
  - Interfaces change
  - Breaking changes announced

- **Review cycle**: Bi-weekly

- **Approval**: Changes require owner of source + target phases
