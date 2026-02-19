# EventConnect Code Review Checklist

**Comprehensive review standards for all code changes across 10 phases.**

> Last updated: February 18, 2026  
> Version: 1.0.0

---

## Table of Contents

1. [Review Process Overview](#review-process-overview)
2. [Universal Checklist](#universal-checklist)
3. [Security Checklist](#security-checklist)
4. [Performance Checklist](#performance-checklist)
5. [Accessibility Checklist](#accessibility-checklist)
6. [Type Safety Checklist](#type-safety-checklist)
7. [Phase-Specific Checklists](#phase-specific-checklists)
8. [Review Sign-Off](#review-sign-off)

---

## Review Process Overview

### Review Flow

```
Author creates PR
       │
       ▼
┌─────────────────────┐
│ Automated checks    │  CI: lint, typecheck, unit tests
│ - Lint              │  Must pass before human review
│ - Type check        │
│ - Unit tests        │
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│ Self-review         │  Author uses this checklist
│ against checklist   │
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│ Peer review         │  2 approvals required for:
│ - Security          │  - Database changes
│ - Logic             │  - Payment code
│ - Patterns          │  - Auth changes
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│ Phase owner review  │  Required for cross-phase changes
│ (if applicable)     │
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│ Merge & Deploy      │
└─────────────────────┘
```

### Required Reviewers by Change Type

| Change Type | Required Reviewers |
|-------------|-------------------|
| UI component | 1 peer + UX (optional) |
| Server action | 1 peer + security check |
| Database migration | 2 peers + Phase 1 owner |
| Payment code | 2 peers + Phase 4 owner |
| Auth code | 2 peers + Phase 3 owner |
| Cross-phase | 1 from each affected phase |
| Dependencies | Tech lead approval |

---

## Universal Checklist

### Code Quality

- [ ] **No console.log** in production code (use proper logging)
- [ ] **No commented-out code** (remove or explain why kept)
- [ ] **Consistent naming** follows project conventions
- [ ] **Functions are focused** (single responsibility)
- [ ] **Magic numbers extracted** to constants
- [ ] **Complex logic documented** with comments

### Testing

- [ ] **Unit tests added** for new business logic
- [ ] **Tests cover edge cases** (null, empty, invalid)
- [ ] **Mock data isolated** to test files only
- [ ] **No test flakiness** (stable assertions)

### Documentation

- [ ] **Complex functions have JSDoc**
- [ ] **API changes documented** in `docs/API_CONTRACTS.md`
- [ ] **New patterns added** to `docs/SHARED_PATTERNS.md`

### Git Hygiene

- [ ] **Commit messages are clear** (conventional commits preferred)
- [ ] **Branch is up to date** with main
- [ ] **No merge conflicts**

---

## Security Checklist

### Authentication & Authorization

- [ ] **Server actions check auth** before processing
  ```typescript
  // CORRECT
  export async function sensitiveAction() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    // ... action
  }
  ```

- [ ] **RBAC enforced** for role-specific operations
  ```typescript
  // CORRECT
  if (userRole !== "VENDOR" && userRole !== "ADMIN") {
    return { success: false, error: { code: "FORBIDDEN" } };
  }
  ```

- [ ] **Users can only access their own data** (unless admin)
  ```typescript
  // CORRECT - Verify ownership
  const booking = await getBooking(bookingId);
  if (booking.customerId !== user.id && user.role !== "ADMIN") {
    throw new Error("Not authorized");
  }
  ```

### Input Validation

- [ ] **All inputs validated** with Zod schemas
  ```typescript
  // CORRECT
  const parsed = mySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: { code: "VALIDATION_ERROR" } };
  }
  ```

- [ ] **SQL injection prevented** (use parameterized queries)
  ```typescript
  // CORRECT - Supabase handles parameterization
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId); // Never string concatenation
  ```

- [ ] **XSS prevention** (no dangerouslySetInnerHTML without sanitization)

### Secrets Management

- [ ] **No secrets in code** (use environment variables)
- [ ] **Client-side env vars** prefixed with `NEXT_PUBLIC_`
- [ ] **Server-only secrets** not exposed to client
  ```typescript
  // CORRECT - Server-only
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  
  // WRONG - Would be exposed
  const stripeSecretKey = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
  ```

### Payment Security

- [ ] **Stripe webhooks verified** with signature
  ```typescript
  // CORRECT
  const event = stripe.webhooks.constructEvent(
    payload,
    signature,
    webhookSecret
  );
  ```

- [ ] **Idempotency keys** used for payment operations
- [ ] **Amounts validated** server-side (never trust client)
  ```typescript
  // CORRECT
  const booking = await getBooking(bookingId);
  const expectedAmount = booking.finalPrice;
  if (paymentAmount !== expectedAmount) {
    throw new Error("Amount mismatch");
  }
  ```

### Data Privacy

- [ ] **Contact info masked** before payment (Phase 5)
  ```typescript
  // CORRECT
  if (booking.status !== "PAID" && booking.status !== "COMPLETED") {
    return maskContact(vendor.phone);
  }
  ```

- [ ] **PII logged carefully** (no emails/phones in logs)

---

## Performance Checklist

### Database Queries

- [ ] **N+1 queries eliminated** (use joins or nested selects)
  ```typescript
  // WRONG - N+1
  const bookings = await getBookings();
  for (const b of bookings) {
    b.vendor = await getVendor(b.vendorId); // N+1!
  }
  
  // CORRECT - Single query with join
  const { data } = await supabase
    .from("bookings")
    .select(`*, vendor:vendor_profiles(*)`);
  ```

- [ ] **Proper indexes used** (explain queries if slow)
- [ ] **Pagination for lists** (no unbounded queries)
  ```typescript
  // CORRECT
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .range(offset, offset + limit - 1);
  ```

- [ ] **Select specific columns** (no `select('*')` for large tables in loops)

### React/Next.js

- [ ] **Server Components by default** (only client when needed)
- [ ] **Proper Suspense boundaries** for async components
- [ ] **Images optimized** (next/image with proper sizing)
  ```tsx
  // CORRECT
  <Image
    src={vendor.avatar}
    alt={vendor.businessName}
    width={200}
    height={200}
    priority={isAboveFold}
  />
  ```

- [ ] **Dynamic imports** for heavy components
  ```typescript
  // CORRECT
  const HeavyChart = dynamic(() => import("./HeavyChart"), {
    loading: () => <ChartSkeleton />,
  });
  ```

### State Management

- [ ] **Minimal client state** (server state via TanStack Query)
- [ ] **Proper query caching** (staleTime, cacheTime configured)
  ```typescript
  // CORRECT
  useQuery({
    queryKey: ["bookings", eventId],
    queryFn: fetchBookings,
    staleTime: 30 * 1000, // 30 seconds
  });
  ```

- [ ] **Optimistic updates** for better UX (with rollback on error)

### Bundle Size

- [ ] **No unnecessary dependencies** (check with `bun pm ls`)
- [ ] **Tree-shakeable imports** (import specific functions, not whole lib)
  ```typescript
  // CORRECT
  import { format } from "date-fns/format";
  
  // WRONG - Imports entire date-fns
  import { format } from "date-fns";
  ```

---

## Accessibility Checklist

### Semantic HTML

- [ ] **Proper heading hierarchy** (h1 -> h2 -> h3, no skips)
- [ ] **Landmark regions** (header, main, nav, footer)
- [ ] **Lists use list elements** (ul/ol for lists, not divs)
- [ ] **Tables for tabular data** (not CSS grid)

### Interactive Elements

- [ ] **Buttons are buttons** (not divs with onClick)
- [ ] **Links are links** (use `<a>` for navigation, `<button>` for actions)
- [ ] **Focus visible** (clear focus indicators)
- [ ] **Focus order logical** (matches visual order)

### Forms

- [ ] **Labels associated** with inputs
  ```tsx
  // CORRECT
  <label htmlFor="eventName">Event Name</label>
  <input id="eventName" name="eventName" />
  
  // Or
  <label>
    Event Name
    <input name="eventName" />
  </label>
  ```

- [ ] **Error messages linked** (aria-describedby)
  ```tsx
  // CORRECT
  <input
    aria-invalid={hasError}
    aria-describedby={hasError ? "eventName-error" : undefined}
  />
  {hasError && <span id="eventName-error">{error}</span>}
  ```

- [ ] **Required fields marked** (aria-required or visual indicator)

### ARIA

- [ ] **ARIA used only when needed** (prefer semantic HTML)
- [ ] **Roles appropriate** (no role="button" on actual buttons)
- [ ] **States announced** (aria-expanded, aria-selected, etc.)
- [ ] **Live regions** for dynamic updates
  ```tsx
  // CORRECT - Status announcements
  <div role="status" aria-live="polite">
    {notification && <p>{notification}</p>}
  </div>
  ```

### Keyboard

- [ ] **All interactive elements keyboard accessible**
- [ ] **Escape closes modals/dropdowns**
- [ ] **Tab navigation works** (no keyboard traps)

---

## Type Safety Checklist

### TypeScript Strictness

- [ ] **No `any` types** (use `unknown` with type guards if needed)
- [ ] **Function return types explicit** for public APIs
  ```typescript
  // CORRECT
  export async function getBooking(id: string): Promise<Result<BookingEntity>>
  
  // WRONG - Implicit return type
  export async function getBooking(id: string) { ... }
  ```

- [ ] **Generic types constrained** properly
- [ ] **Null/undefined handled** (strict null checks)

### Domain Types

- [ ] **Database types mapped** to domain types
  ```typescript
  // CORRECT - Explicit mapping
  function mapBookingFromDb(row: DbBooking): BookingEntity {
    return {
      id: row.id,
      eventId: row.event_id,
      // ...
    };
  }
  ```

- [ ] **Shared types in** `src/types/domain.ts`
- [ ] **No type duplication** across files

### API Contracts

- [ ] **Input types defined** (Zod schemas)
- [ ] **Output types defined** (Return types)
- [ ] **Error types consistent** across API boundaries

---

## Phase-Specific Checklists

### Phase 1: Data Layer

- [ ] **RLS policies defined** for all tables
- [ ] **Migrations are reversible** (down migration provided)
- [ ] **Indexes added** for query patterns
- [ ] **Foreign keys with** `ON DELETE` behavior defined
- [ ] **Type mappings correct** between DB and domain

### Phase 2: Booking Engine

- [ ] **State transitions validated** by state machine
- [ ] **Race conditions handled** (optimistic locking)
- [ ] **Expiry logic idempotent** (safe to run multiple times)
- [ ] **Audit trail maintained** for all transitions
- [ ] **Reliability score updates** atomic with booking changes

### Phase 3: Authentication

- [ ] **Password requirements enforced**
- [ ] **Session expiration handled** gracefully
- [ ] **Role checks in middleware** AND server actions
- [ ] **Onboarding flow complete** before vendor can receive requests
- [ ] **Logout clears all state**

### Phase 4: Payments

- [ ] **Idempotency keys** used for all Stripe calls
- [ ] **Webhook handlers idempotent** (handle duplicates)
- [ ] **Ledger entries match** Stripe transactions
- [ ] **Refund calculations tested** for all tiers
- [ ] **Penalty recovery** integrated with payouts

### Phase 5: Realtime Messaging

- [ ] **Channels properly scoped** (no cross-booking leaks)
- [ ] **Presence cleanup** on unmount
- [ ] **Contact reveal gated** by status
- [ ] **Message persistence** before realtime broadcast
- [ ] **Read receipts** eventual consistency acceptable

### Phase 6: Admin Operations

- [ ] **All admin actions logged** immutably
- [ ] **Reason required** for all overrides
- [ ] **Dispute resolution** triggers correct payment actions
- [ ] **Vendor suspension** prevents new requests
- [ ] **Audit trail** queryable

---

## Review Sign-Off

### Author Self-Review

Before requesting review, author confirms:

- [ ] I have run `bun run lint` with no errors
- [ ] I have run `bun run typecheck` with no errors
- [ ] I have run `bun run build` successfully
- [ ] I have reviewed my changes against this checklist
- [ ] I have added/updated tests as needed
- [ ] I have updated documentation as needed

### Reviewer Checklist

Reviewer confirms:

- [ ] Code is readable and maintainable
- [ ] Security checklist items verified
- [ ] Performance considerations addressed
- [ ] Accessibility requirements met (for UI)
- [ ] Tests cover critical paths
- [ ] Documentation updated

### Cross-Phase Review (if applicable)

For changes affecting multiple phases:

- [ ] Phase owners from affected phases have reviewed
- [ ] Integration points documented
- [ ] No breaking changes without migration plan

### Final Approval

- [ ] All comments resolved
- [ ] CI checks passing
- [ ] Required reviewers approved
- [ ] Squash commits if needed

---

## Document Maintenance

- **Update this checklist** when:
  - New security requirements discovered
  - Performance patterns evolve
  - Accessibility standards update
  - New phase-specific requirements added

- **Review cycle**: Monthly

- **Feedback**: Submit suggestions via PR to this document
