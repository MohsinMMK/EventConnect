# EventConnect Implementation Guide

> **Active Development Guide** - Only current and upcoming phases
> **Last Updated:** February 22, 2026
> **Current Phase:** 4 ✅ Complete
> **Next Phase:** 5 - Realtime Messaging, Privacy, and Trust Layer

---

## Quick Status

| Phase | Name | Status | Key Deliverable |
|-------|------|--------|-----------------|
| 1 | Data Layer | ✅ Complete | Supabase-backed services |
| 2 | Booking Engine | ✅ Complete | State machine, 12h expiry |
| 3 | Authentication | ✅ Complete | RBAC, onboarding, KYC |
| 4 | Payments | ✅ Complete | Razorpay/Stripe, ledger |
| **5** | **Realtime/Privacy** | 🔄 **NEXT** | **Messaging, reviews, contact reveal** |
| 6 | Admin Operations | ⏳ Planned | Dispute workbench |
| 7-10 | Quality → Growth | ⏳ Planned | Testing, perf, observability, growth |

---

## Phase 5: Realtime Messaging, Privacy, and Trust Layer

### Objective
Implement booking-scoped realtime messaging, enforce privacy controls (contact reveal only after PAID), and build the double-blind review system.

### Dependencies
- ✅ Phase 1: `messages` table exists
- ✅ Phase 2: Booking status machine
- ✅ Phase 3: Auth guards (`requireCustomer()`, `requireVendor()`)
- ✅ Phase 4: `PAID` status triggers

### Scope

#### 5.1 Realtime Messaging (Primary)
```
Database: messages table (already exists in schema)
├── booking_id FK (scopes messages to booking)
├── sender_id FK
├── content text
├── is_read boolean
└── created_at timestamp

Features:
├── Supabase Realtime subscription per booking
├── Message persistence
├── Read receipts
├── Optimistic UI updates
└── Pagination (load more)
```

**Files to Create:**
- `src/app/(shared)/messages/[bookingId]/page.tsx` - Messaging UI
- `src/app/(shared)/messages/[bookingId]/actions.ts` - sendMessage, markAsRead
- `src/features/messaging/use-messages-realtime.ts` - Realtime hook
- `src/features/messaging/message-list.tsx` - Message display
- `src/features/messaging/message-input.tsx` - Input component

**Database:** Already exists in migration `20260217_init_eventconnect.sql`

#### 5.2 Privacy Controls
```
Contact Reveal Logic:
├── Phone masked until booking.status IN ('PAID', 'COMPLETED')
├── Server-side validation (no client bypass)
├── UI shows "Revealed after payment" badge
└── One-tap call button after reveal
```

**Files to Create:**
- `src/lib/privacy.ts` - Contact reveal logic
- `src/components/shared/contact-reveal-banner.tsx` - UI component

#### 5.3 Review System (Double-Blind)
```
Review Eligibility:
├── Event date has passed
├── booking.status = 'PAID' or 'COMPLETED'
├── Both parties review independently
├── Reviews revealed simultaneously after:
│   ├── Both submit, OR
│   └── 7 days after first review
└── Update vendor reliability score
```

**Files to Create:**
- `src/services/reviews.ts` - Review service
- `src/features/reviews/use-review-eligibility.ts` - Eligibility hook
- `src/features/reviews/review-modal.tsx` - Submission UI
- `src/app/(shared)/reviews/actions.ts` - submitReview

### Exit Criteria
- [ ] Messages sync across devices via Realtime
- [ ] Contact data cannot leak pre-payment (test with API calls)
- [ ] Review submission works after event date
- [ ] Double-blind reveal works (both submit or 7-day timeout)

---

## Phase 6: Admin Operations and Dispute Resolution

### Objective
Transform static admin screens into operational tooling with dispute resolution workflows.

### Dependencies
- ✅ Phase 4: Payments for refund processing
- ✅ Phase 5: Messaging for dispute context

### Scope
1. **Dispute Resolution Workbench**
   - Filterable disputes table
   - Resolution workflow (customer wins/vendor wins/split)
   - Automatic refund processing
   - Audit trail logging

2. **Vendor Management**
   - Suspend/unsuspend with reason
   - Verification workflow
   - Penalty waiver interface

**Files to Create:**
- `src/app/(admin)/actions/resolve-dispute.ts`
- `src/app/(admin)/actions/suspend-vendor.ts`
- `src/app/(admin)/actions/waive-penalty.ts`
- `src/features/admin/dispute-resolution-form.tsx`
- `src/features/admin/vendors-management.tsx`

---

## Phase 7-10: Non-Functional Requirements

### Phase 7: Quality Engineering
- Unit tests (80%+ coverage)
- Integration tests for critical paths
- E2E tests (Playwright)
- CI/CD pipeline
- Security hardening (rate limiting, input sanitization)

### Phase 8: Performance & Accessibility
- Performance budgets (LCP < 2.5s)
- WCAG 2.1 AA compliance
- SEO optimization
- Image/font optimization

### Phase 9: Observability
- Sentry error tracking
- PostHog analytics
- Health checks (`/api/health`)
- Metrics endpoint (`/api/metrics`)
- Runbooks and rollback procedures

### Phase 10: Growth Loop
- Push notifications
- Vendor analytics dashboard
- Event templates
- Referral program
- A/B testing framework

---

## Technical Standards

### For Each New Phase

1. **Database Changes** (if needed):
   ```bash
   # Create migration
   supabase migration new phase5_messaging_updates
   ```

2. **Service Layer**:
   - Create/update service in `src/services/`
   - Export types from separate `*-types.ts` file
   - Use `Result<T>` pattern for error handling

3. **Server Actions**:
   - Place in `(customer)/actions/`, `(vendor)/actions/`, `(admin)/actions/`
   - Use auth guards (`requireCustomer()`, etc.)
   - Apply rate limiting for mutations

4. **UI Components**:
   - Place in `src/features/{feature}/`
   - Use shadcn/ui primitives
   - Add `"use client"` when using hooks/browser APIs

### Patterns Reference

**Supabase Realtime Subscription:**
```typescript
// src/features/messaging/use-messages-realtime.ts
export function useMessagesRealtime(bookingId: string) {
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${bookingId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `booking_id=eq.${bookingId}`,
      }, (payload) => {
        // Handle new message
      })
      .subscribe();
    
    return () => { supabase.removeChannel(channel); };
  }, [bookingId]);
}
```

**Type Casting (Supabase Relations):**
```typescript
// Cast relation arrays
const event = ((booking.event as unknown) as Event[])?.[0];
```

**Link Href Casting:**
```typescript
<Link href={"/path" as any}>Link</Link>
```

---

## Build Commands

```bash
# Development
bun run dev

# Quality checks (run before committing)
bun run lint
bun run typecheck
bun run build

# Testing
bun run test
bun run test:e2e
```

---

## Next Actions

**When implementing Phase 5:**
1. Read `docs/NEXT_PHASE.md` (detailed Phase 5 spec)
2. Check `docs/ARCHIVE/PHASE4_SUMMARY.md` for payment integration points
3. Implement in order: Messaging → Privacy → Reviews
4. Run `bun run build` to verify

**Archive References** (for historical context):
- `docs/ARCHIVE/PHASE1_SUMMARY.md` through `PHASE4_SUMMARY.md`
- `docs/ARCHIVE/EXECUTION_TIMELINE.md`
- `docs/ARCHIVE/SHARED_PATTERNS.md` (patterns still valid)
