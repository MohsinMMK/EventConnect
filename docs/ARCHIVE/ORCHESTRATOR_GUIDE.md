# EventConnect Orchestrator Guide

**Master coordination document for the 10-phase implementation of EventConnect.**

> Last updated: February 18, 2026  
> Version: 1.0.0  
> Status: Active

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Phase Overview](#phase-overview)
3. [Phase Dependencies](#phase-dependencies)
4. [Integration Architecture](#integration-architecture)
5. [Cross-Phase Communication](#cross-phase-communication)
6. [Database Evolution Strategy](#database-evolution-strategy)
7. [Error Handling Standards](#error-handling-standards)
8. [Testing Strategy](#testing-strategy)
9. [Risk Mitigation](#risk-mitigation)

---

## Executive Summary

This guide serves as the **central coordination hub** for implementing EventConnect, a request-to-book event services marketplace. It defines how the 10 implementation phases work together, what dependencies exist, and how to maintain consistency across phase boundaries.

### Key Principles

1. **Phase 1 is the foundation** - All other phases depend on it
2. **No phase works in isolation** - Each phase must consider integration points
3. **Types are contracts** - TypeScript types define cross-phase boundaries
4. **Database migrations are shared** - Schema changes affect multiple phases
5. **Shared patterns reduce friction** - Use established patterns from `docs/SHARED_PATTERNS.md`

---

## Phase Overview

| Phase | Name | Status | Key Deliverable | Risk Level |
|-------|------|--------|-----------------|------------|
| 1 | Real Data Layer | 🟡 In Progress | Supabase-backed services | High |
| 2 | Booking Engine | ⚪ Not Started | State-machine enforcement | High |
| 3 | Authentication | ⚪ Not Started | RBAC + onboarding flows | Medium |
| 4 | Payments | ⚪ Not Started | Stripe Connect integration | Critical |
| 5 | Realtime Messaging | ⚪ Not Started | Supabase Realtime wiring | Medium |
| 6 | Admin Operations | ⚪ Not Started | Dispute resolution workbench | Medium |
| 7 | Quality Engineering | ⚪ Not Started | Test suites + CI/CD | Medium |
| 8 | Performance | ⚪ Not Started | Optimization + accessibility | Low |
| 9 | Observability | ⚪ Not Started | Monitoring + analytics | Low |
| 10 | Growth Loop | ⚪ Not Started | Post-launch features | Low |

**Legend:**
- 🔴 Critical risk: Failure blocks launch
- 🟡 High risk: Significant impact on other phases
- 🟢 Low risk: Can be addressed iteratively

---

## Phase Dependencies

### Dependency Diagram

```
                    ┌─────────────────────────────────────┐
                    │         Phase 1: Data Layer         │
                    │    (Foundation for ALL phases)      │
                    └─────────────┬───────────────────────┘
                                  │
           ┌──────────────────────┼──────────────────────┐
           │                      │                      │
           ▼                      ▼                      ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
│  Phase 2:        │   │  Phase 3:        │   │  Phase 6:        │
│  Booking Engine  │   │  Authentication  │   │  Admin Ops       │
│                  │   │                  │   │  (can start      │
│  → Phase 4, 5    │   │  → Phase 2,4,5,6 │   │   parallel)      │
└────────┬─────────┘   └────────┬─────────┘   └──────────────────┘
         │                      │
         │    ┌─────────────────┘
         │    │
         ▼    ▼
┌─────────────────────────────────────┐
│         Phase 4: Payments           │
│    (depends on Booking + Auth)      │
│         → Phase 6 (disputes)        │
└─────────────┬───────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│      Phase 5: Realtime Messaging    │
│    (depends on Booking + Auth)      │
└─────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│    Phase 7, 8, 9: Non-Functional    │
│   (Quality, Performance, Observ)    │
│    (depend on ALL functional)       │
└─────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│      Phase 10: Growth Loop          │
│      (depends on core stability)    │
└─────────────────────────────────────┘
```

### Critical Path

```
Phase 1 → Phase 2 → Phase 4 → Phase 6 → Phase 7 → Phase 9
     ↘ Phase 3 ↗      ↘ Phase 5 ↗
```

The **critical path** determines minimum time to launch:
1. **Phase 1** → **Phase 2** → **Phase 4** → **Phase 7** → **Phase 9**
2. **Phase 3** can parallelize with Phase 2 (but blocks Phase 4 completion)
3. **Phase 5** and **Phase 6** can parallelize after Phase 4
4. **Phase 7-9** must wait for all functional phases

---

## Integration Architecture

### How Phases Communicate

Phases communicate through **three primary mechanisms**:

#### 1. Shared Service Layer (Primary)

```typescript
// src/services/*.ts - Shared between phases
// Example: Booking service used by Phase 2, 4, 5, 6

export class BookingService {
  // Phase 2: State machine integration
  async transitionStatus(bookingId: string, target: BookingStatus): Promise<...>
  
  // Phase 4: Payment-triggered transitions
  async markPaid(bookingId: string, paymentIntentId: string): Promise<...>
  
  // Phase 5: Realtime notifications
  async subscribeToUpdates(bookingId: string, callback: ...): Promise<...>
  
  // Phase 6: Admin overrides
  async adminOverrideStatus(bookingId: string, ...): Promise<...>
}
```

#### 2. Database as Event Source

Schema-level triggers communicate state changes:

```sql
-- Phase 2 booking changes trigger Phase 4 payment actions
CREATE TRIGGER booking_status_change
AFTER UPDATE ON bookings
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION notify_status_change();
```

#### 3. Direct Server Action Calls

```typescript
// Phase-coordinated server actions
// src/app/(customer)/actions/process-payment.ts (Phase 4)
// Calls: src/services/bookings.ts (Phase 2) + src/services/payments.ts (Phase 4)
```

### Integration Points Matrix

| From Phase | To Phase | Integration Point | Contract |
|------------|----------|-------------------|----------|
| 1 (Data) | 2-10 | Database schema | `src/lib/supabase/types.ts` |
| 1 (Data) | 2-10 | Repository pattern | `src/lib/supabase/repository.ts` |
| 2 (Booking) | 4 (Payments) | Booking status → Payment trigger | `BookingStatus.PAID` transition |
| 2 (Booking) | 5 (Messaging) | Status change → Realtime event | Supabase Realtime channel |
| 3 (Auth) | All | User context | `UserProfile` + `middleware.ts` |
| 4 (Payments) | 6 (Admin) | Dispute → Refund workflow | `refunds` table + actions |
| 2 (Booking) | 6 (Admin) | Dispute escalation | `DISPUTED` status transition |

---

## Cross-Phase Communication

### When Multiple Phases Touch the Same File

**Coordination Strategy:**

1. **Identify the file owner** - The phase that created it initially owns it
2. **Document integration needs** - File owner updates API contracts in `docs/API_CONTRACTS.md`
3. **Use feature flags** - For breaking changes, gate with feature flags
4. **Coordinate migrations** - Database schema changes require cross-phase review

**Example Scenario:**

Both Phase 2 (Booking Engine) and Phase 4 (Payments) modify `src/services/bookings.ts`:

```typescript
// File owner: Phase 2
// Integration: Phase 4 adds payment-related methods

export class BookingService {
  // Phase 2 owns these
  async createBooking(...): Promise<...>
  async transitionStatus(...): Promise<...>
  
  // Phase 4 adds these (via PR to Phase 2 branch)
  async markPaid(...): Promise<...>
  async processRefund(...): Promise<...>
}
```

### Coordination Workflow

```
Phase A wants to modify shared file
         │
         ▼
┌─────────────────────┐
│ Check API_CONTRACTS │
│ for interface spec  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Create feature      │
│ branch from main    │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Implement changes   │
│ Update API_CONTRACTS│
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Cross-phase review  │
│ (impacted phases)   │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Merge to main       │
│ Notify all phases   │
└─────────────────────┘
```

---

## Database Evolution Strategy

### Migration Naming Convention

```
YYYYMMDDX_description_phaseN.sql

Examples:
- 20260217_init_eventconnect.sql              # Phase 1
- 20260218_booking_state_machine_phase2.sql   # Phase 2
- 20260219_stripe_connect_phase4.sql          # Phase 4
```

**Rules:**
1. **Sequential numbering** within same date: `_01_`, `_02_`, etc.
2. **Phase suffix** indicates ownership
3. **Description** is snake_case and descriptive
4. **No editing** published migrations - create new ones

### Schema Change Coordination

```
┌─────────────────────────────────────────────────────────────┐
│                    SCHEMA CHANGE WORKFLOW                    │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Proposing Phase creates RFC in:                         │
│     docs/rfcs/YYYYMMDD_schema_change_description.md         │
│                                                              │
│  2. RFC includes:                                           │
│     - Affected tables/columns                               │
│     - Impact assessment per phase                           │
│     - Rollback plan                                         │
│     - Migration script                                      │
│                                                              │
│  3. Cross-phase review (48hr window)                        │
│     - Phase 1 reviews all changes                           │
│     - Impacted phases approve                               │
│                                                              │
│  4. RFC approved → migration created                        │
│                                                              │
│  5. Migration tested in staging                             │
│                                                              │
│  6. Production deployment                                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Rollback Procedures

**Database Rollback:**

```sql
-- For each migration, create corresponding rollback
-- Naming: 20260218_booking_state_machine_phase2_rollback.sql

-- Example rollback content:
DROP TABLE IF EXISTS booking_transitions CASCADE;
DROP TRIGGER IF EXISTS enforce_transition_rules ON bookings;
```

**Code Rollback:**

```bash
# Feature flag rollback (preferred for app code)
# Set flag in src/lib/feature-flags.ts

# Git rollback (for critical issues)
git revert <commit-hash>
bun run migrate:rollback
```

---

## Error Handling Standards

### Error Hierarchy

```typescript
// src/lib/errors.ts (create this file in Phase 1)

export class EventConnectError extends Error {
  constructor(
    message: string,
    public code: string,
    public phase: string,      // Which phase owns this error
    public severity: 'low' | 'medium' | 'high' | 'critical',
    public retryable: boolean,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'EventConnectError';
  }
}

// Phase-specific errors extend base
export class BookingStateError extends EventConnectError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'BOOKING_STATE_INVALID', 'Phase 2', 'high', false, context);
  }
}

export class PaymentProcessingError extends EventConnectError {
  constructor(message: string, stripeError?: unknown) {
    super(message, 'PAYMENT_FAILED', 'Phase 4', 'critical', true, { stripeError });
  }
}
```

### Error Response Pattern

```typescript
// All service methods return standardized result

export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: EventConnectError;
  meta?: {
    phase: string;
    timestamp: string;
    requestId: string;
  };
}

// Usage in UI
const result = await bookingService.transitionStatus(...);

if (!result.success) {
  // Phase-aware error handling
  if (result.error?.phase === 'Phase 4' && result.error?.retryable) {
    showRetryDialog(result.error);
  } else {
    showErrorToast(result.error);
  }
}
```

### Cross-Phase Error Propagation

```
┌────────────────────────────────────────────────────────────┐
│                    ERROR FLOW EXAMPLE                       │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  User clicks "Pay Now"                                     │
│       │                                                    │
│       ▼                                                    │
│  ┌────────────────────┐                                    │
│  │  UI Action         │                                    │
│  │  (Phase 8)         │                                    │
│  └────────┬───────────┘                                    │
│           │                                                │
│           ▼                                                │
│  ┌────────────────────┐                                    │
│  │  process-payment   │  Stripe error                      │
│  │  (Phase 4)         │ ────────────→ PaymentProcessingError
│  └────────┬───────────┘                                    │
│           │                                                │
│           ▼                                                │
│  ┌────────────────────┐                                    │
│  │  update booking    │  State conflict                    │
│  │  (Phase 2)         │ ────────────→ BookingStateError    │
│  └────────┬───────────┘                                    │
│           │                                                │
│           ▼                                                │
│  ┌────────────────────┐                                    │
│  │  Error mapped to   │                                    │
│  │  user message      │                                    │
│  │  by error.code     │                                    │
│  └────────────────────┘                                    │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

---

## Testing Strategy

### Testing Pyramid by Phase

```
                    ╱╲
                   ╱  ╲
                  ╱ E2E╲           Phase 7, 9
                 ╱  5%  ╲          Critical user journeys
                ╱────────╲
               ╱Integration╲        Phase 7
              ╱    15%     ╲       Cross-phase workflows
             ╱──────────────╲
            ╱     Unit       ╲     Each Phase
           ╱      80%        ╲    Phase-specific logic
          ╱────────────────────╲
```

### Phase-Specific Testing Focus

| Phase | Test Focus | Test Types |
|-------|------------|------------|
| 1 | Repository queries, type mappings | Unit + Integration |
| 2 | State machine transitions | Unit (exhaustive) |
| 3 | Auth flows, RBAC guards | Integration + E2E |
| 4 | Payment flows, idempotency | Integration (mock Stripe) |
| 5 | Realtime sync, privacy | Integration |
| 6 | Admin actions, audit trails | Unit + Integration |
| 7 | All of above + CI pipeline | All types |
| 8 | Performance budgets | E2E (Lighthouse) |
| 9 | Observability integration | Integration |
| 10 | Growth features | A/B testing |

### Cross-Phase Integration Testing

```typescript
// Example: Phase 2 + 4 integration test
// src/test/integration/booking-payment-flow.test.ts

describe('Phase 2-4 Integration: Booking → Payment Flow', () => {
  it('should transition ACCEPTED → PAID and trigger payout calculation', async () => {
    // Arrange: Phase 2 creates booking
    const booking = await bookingService.createBooking(...);
    await bookingService.transitionStatus(booking.id, 'ACCEPTED');
    
    // Act: Phase 4 processes payment
    const payment = await paymentService.processPayment(booking.id, ...);
    
    // Assert: Phase 2 state updated + Phase 4 ledger entry created
    const updatedBooking = await bookingService.getById(booking.id);
    expect(updatedBooking.status).toBe('PAID');
    expect(updatedBooking.stripePaymentIntentId).toBe(payment.intentId);
    
    const ledgerEntry = await ledgerService.getByBookingId(booking.id);
    expect(ledgerEntry.amount).toBe(booking.finalPrice);
  });
});
```

### Test Data Management

```typescript
// src/test/fixtures/cross-phase-fixtures.ts

export const createBookingForPaymentTesting = async () => {
  // Creates consistent test data spanning Phase 2 + 4
  return {
    customer: await createTestCustomer(),
    vendor: await createTestVendorWithStripeAccount(),
    event: await createTestEvent(),
    booking: await createTestBooking({
      status: 'ACCEPTED',
      quotedPrice: 100000,
    }),
  };
};
```

---

## Risk Mitigation

### Phase-Level Risk Register

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Phase 1 schema changes break Phase 4 | High | Critical | Schema RFC process, migration tests |
| Phase 2 state machine incompatible with Phase 4 payments | Medium | Critical | Joint design review before implementation |
| Phase 3 auth delays block Phase 4 | Medium | High | Parallel implementation with mocks |
| Phase 4 Stripe integration complexity | Medium | Critical | Early Stripe sandbox testing |
| Cross-phase type inconsistencies | Medium | Medium | Centralized types in `src/types/domain.ts` |
| Database migration conflicts | Low | High | Migration naming convention, sequential execution |

### Contingency Plans

**If Phase 4 (Payments) is Delayed:**

```
Option A: Launch with "Pay at Venue" mode
- Skip Phase 4 for MVP
- Implement Phase 4 post-launch
- Risk: Lower conversion, trust issues

Option B: Simplified payment flow
- Use Stripe Checkout instead of Connect
- Reduce payout automation
- Risk: Manual payout overhead
```

**If Schema Changes Break Multiple Phases:**

```
1. Immediate: Rollback migration
2. Short-term: Hotfix with compatibility layer
3. Long-term: RFC v2 with broader review
```

---

## Appendices

### A. Phase Owner Contacts

| Phase | Owner | Review Responsibilities |
|-------|-------|------------------------|
| 1 | Data Team | All database changes |
| 2 | Booking Team | Status transitions |
| 3 | Auth Team | Security reviews |
| 4 | Payments Team | Financial correctness |
| 5-10 | Feature Teams | Integration compliance |

### B. Quick Reference Links

- [Shared Patterns](./SHARED_PATTERNS.md)
- [Execution Timeline](./EXECUTION_TIMELINE.md)
- [Phase Dependencies](./PHASE_DEPENDENCIES.md)
- [API Contracts](./API_CONTRACTS.md)
- [Code Review Checklist](./CODE_REVIEW_CHECKLIST.md)

### C. Decision Log

| Date | Decision | Rationale | Impact |
|------|----------|-----------|--------|
| 2026-02-18 | Service layer over direct DB calls | Maintainability, testability | All phases |
| 2026-02-18 | Shared error hierarchy | Consistent error handling | All phases |
| 2026-02-18 | Migration naming with phase suffix | Traceability | Phase 1 owner |

---

## Document Maintenance

- **Update this document** when:
  - New integration points are discovered
  - Phase dependencies change
  - Schema evolution strategy updates
  - New cross-cutting concerns identified

- **Review cycle**: Weekly during active development

- **Approval**: Changes require sign-off from Phase 1 owner + impacted phase owners
