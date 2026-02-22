# Phase 2: Booking Engine and State-Machine Enforcement - Research

**Researched:** 2026-02-22
**Domain:** Booking state machine, PostgreSQL functions, Supabase Edge Functions, optimistic locking
**Confidence:** HIGH

## Summary

Phase 2 is primarily about **hardening existing infrastructure**, not building from scratch. The codebase already contains:
- A TypeScript state machine (`src/services/booking-state-machine.ts`) with `VALID_TRANSITIONS`, actor-role validation, and trigger definitions
- PostgreSQL functions (`transition_booking_status`, `submit_booking_request`, `expire_pending_bookings`) in migration `20260218_phase2_booking_enforcement.sql`
- A Supabase Edge Function (`expire-pending-bookings/index.ts`) that calls the DB function
- Server actions (`src/app/actions/bookings.ts`) wired to the transition RPC
- An audit table (`booking_transition_logs`) with RLS policies

The work is about **closing gaps**: ensuring the TypeScript and SQL state machines are aligned, the legacy `updateBookingStatus` bypass is removed, duplicate event+vendor checks are enforced (not just idempotency key), the cron job is actually scheduled, reliability score decrements cover all negative outcomes, and the version column is used for client-side optimistic locking retries.

**Primary recommendation:** Harden the existing DB functions and TypeScript layer to be fully consistent, remove the legacy bypass path, add proper duplicate detection, schedule the cron, and add integration tests for the state machine.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| BOOK-01 | Booking status transitions enforced server-side via state machine | PostgreSQL `transition_booking_status` already validates transitions with `FOR UPDATE` lock. TypeScript `BookingStateMachine` mirrors the rules. Gap: the legacy `updateBookingStatus` function bypasses the state machine when no `actorId` is provided. |
| BOOK-02 | Invalid transitions blocked with clear error messages | The DB function returns `jsonb` with `success: false` and descriptive error. The TypeScript service propagates this. Already mostly working. |
| BOOK-03 | Every transition logged in `booking_transition_logs` | The DB function inserts into `booking_transition_logs` on every transition. `submit_booking_request` logs the initial PENDING state. Already implemented. |
| BOOK-04 | 12-hour auto-expiry via server-side cron | `expire_pending_bookings` DB function exists. Edge Function exists. Gap: no cron schedule is configured (needs `supabase/config.toml` or pg_cron setup). |
| BOOK-05 | Idempotent submission - duplicate event+vendor rejected | Current idempotency uses a key stored in `metadata->>'idempotency_key'`. Gap: does NOT check for existing active booking for same event+vendor pair regardless of key. Need a unique constraint or check. |
| BOOK-06 | Optimistic locking prevents race conditions | `version` column exists. `transition_booking_status` uses `WHERE version = v_version`. Already implemented at DB level. Gap: TypeScript service doesn't pass/check version from client. |
| BOOK-07 | Vendor reliability score decrements on declined/expired/cancelled | `expire_pending_bookings` decrements by 0.1. `calculate_vendor_penalty` decrements by 0.5. Gap: REJECTED status does not trigger a reliability decrement. |
</phase_requirements>

## Standard Stack

### Core (already in use)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Supabase PostgreSQL | - | State machine enforcement via PL/pgSQL functions | Already the DB layer; `FOR UPDATE` row locking is the correct pattern |
| Supabase Edge Functions | Deno | Cron-triggered expiry | Already scaffolded; Deno runtime for serverless |
| Zod | 3.x | Input validation in server actions | Already used in all actions |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| pg_cron (Supabase) | Built-in | Schedule the expiry function | For the 12-hour expiry cron |

No new libraries are needed for this phase.

## Architecture Patterns

### Pattern 1: Database-Enforced State Machine
**What:** All state transitions go through a single PostgreSQL function that validates, updates, and logs atomically.
**When to use:** Always -- this is the ONLY path for status changes.
**Key:** The `FOR UPDATE` lock + version check in `transition_booking_status` prevents race conditions.

```sql
-- Already exists in migration. The pattern:
SELECT status, version INTO v_current_status, v_version
FROM bookings WHERE id = p_booking_id FOR UPDATE;
-- validate transition
UPDATE bookings SET status = p_new_status WHERE id = p_booking_id AND version = v_version;
-- log to audit table
INSERT INTO booking_transition_logs (...);
```

### Pattern 2: TypeScript Mirror for UI Logic
**What:** `BookingStateMachine` class provides client-side validation for UI (show/hide buttons) without being authoritative.
**When to use:** In components to determine which actions to show. Never trust it for enforcement.

### Pattern 3: Edge Function Cron for Expiry
**What:** A Supabase Edge Function invoked on a schedule calls `expire_pending_bookings()` RPC.
**When to use:** Every 5 minutes (or configurable interval) to catch expired bookings.

### Anti-Patterns to Avoid
- **Direct status UPDATE bypassing the RPC:** The legacy `updateBookingStatus` path that does a raw `.update()` MUST be removed or gated to always use the RPC.
- **Client-side expiry enforcement:** The 12-hour timer in UI is display-only. Never expire bookings from the client.
- **Idempotency by key alone:** Must also check event+vendor uniqueness for active bookings.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Row-level locking | Application-level locks | PostgreSQL `FOR UPDATE` | DB handles concurrency correctly |
| Cron scheduling | Custom timer/setInterval | Supabase pg_cron or Edge Function cron | Survives restarts, observable |
| Audit trail | Application-side logging | DB trigger or in-function INSERT | Atomic with the transition |

## Common Pitfalls

### Pitfall 1: Legacy Bypass Path
**What goes wrong:** `updateBookingStatus` without `actorId` does a raw UPDATE, skipping the state machine entirely.
**Why it happens:** It was a Phase 1 convenience method.
**How to avoid:** Remove or deprecate the raw update path. All transitions must go through `transitionBookingStatus` which calls the RPC.

### Pitfall 2: Idempotency Key vs. Duplicate Detection
**What goes wrong:** Same customer submits booking for same event+vendor with different idempotency keys, creating duplicates.
**Why it happens:** Current check is only on `metadata->>'idempotency_key'`, not on the business key (event_id + vendor_id).
**How to avoid:** Add a check in `submit_booking_request` for existing active bookings (status NOT IN terminal states) for the same event_id + vendor_id. Consider a partial unique index.

### Pitfall 3: Cron Not Scheduled
**What goes wrong:** Edge function exists but never runs, so bookings never auto-expire.
**Why it happens:** No cron configuration has been set up yet.
**How to avoid:** Configure pg_cron in Supabase dashboard or via migration: `SELECT cron.schedule('expire-bookings', '*/5 * * * *', $$SELECT expire_pending_bookings()$$);`

### Pitfall 4: System Actor for Cron
**What goes wrong:** The cron uses a hardcoded UUID (`00000000-0000-0000-0000-000000000000`) as the system actor, which may not exist in the `users` table, causing FK violation.
**Why it happens:** The `booking_transition_logs.actor_id` references `users(id)`.
**How to avoid:** Create a system user row OR make `actor_id` nullable for system actions OR use a sentinel system user that exists in the DB.

### Pitfall 5: REJECTED Not Decrementing Reliability
**What goes wrong:** Vendor rejects a booking but reliability score is unchanged.
**Why it happens:** Only expiry and cancellation paths call `decrement_reliability_score`.
**How to avoid:** Add reliability decrement in the transition function when status moves to REJECTED (smaller penalty than expiry, e.g., 0.05).

## Code Examples

### Removing Legacy Bypass
```typescript
// BEFORE (dangerous - bypasses state machine)
export async function updateBookingStatus(bookingId, status, options?) {
  if (options?.actorId) { /* uses RPC */ }
  else { /* raw UPDATE - BAD */ }
}

// AFTER (all paths use RPC)
export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
  actorId: string,
  reason?: string,
  metadata?: Record<string, unknown>,
): Promise<BookingTransitionResult> {
  return transitionBookingStatus(bookingId, status, actorId, reason, metadata);
}
```

### Duplicate Detection (SQL addition to submit_booking_request)
```sql
-- Add to submit_booking_request before creating new booking:
SELECT id INTO v_existing_booking_id
FROM public.bookings
WHERE event_id = p_event_id
  AND vendor_id = p_vendor_id
  AND status NOT IN ('REJECTED', 'EXPIRED_12H', 'VENDOR_CANCELLED', 'CUSTOMER_CANCELLED')
LIMIT 1;

IF v_existing_booking_id IS NOT NULL THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', 'An active booking already exists for this event and vendor',
    'existing_booking_id', v_existing_booking_id
  );
END IF;
```

### pg_cron Setup
```sql
-- In a new migration:
SELECT cron.schedule(
  'expire-pending-bookings',
  '*/5 * * * *',
  $$SELECT public.expire_pending_bookings()$$
);
```

### System User Seed
```sql
-- Create a system user for automated transitions
INSERT INTO public.users (id, email, full_name, role)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  'system@eventconnect.internal',
  'System',
  'ADMIN'
) ON CONFLICT (id) DO NOTHING;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Application-level state checks | DB-enforced with FOR UPDATE | Already implemented | Correct concurrency |
| Manual expiry checks | pg_cron + DB function | Needs scheduling | Automated enforcement |

## Open Questions

1. **pg_cron availability**
   - What we know: Supabase projects have pg_cron available via the dashboard
   - What's unclear: Whether the project's Supabase plan includes pg_cron or if we need to use Edge Function cron triggers instead
   - Recommendation: Try pg_cron first (simpler), fall back to Supabase cron trigger on Edge Function

2. **Reliability score decrement values**
   - What we know: Expiry = -0.1, Cancellation = -0.5
   - What's unclear: What should REJECTED be? What's the recovery mechanism?
   - Recommendation: REJECTED = -0.05 (vendor made a conscious decision, less severe than ghosting)

3. **CUSTOMER_CANCELLED from PENDING**
   - What we know: CLAUDE.md says PENDING can go to CANCELLED, but the DB function only allows ACCEPTED/REJECTED/EXPIRED_12H from PENDING
   - What's unclear: Should customers be able to cancel a pending request?
   - Recommendation: Yes, add CUSTOMER_CANCELLED as valid from PENDING (customer changed their mind before vendor responded)

## Sources

### Primary (HIGH confidence)
- `supabase/migrations/20260218_phase2_booking_enforcement.sql` - existing DB functions
- `src/services/booking-state-machine.ts` - TypeScript state machine
- `src/services/bookings.ts` - booking service layer
- `src/app/actions/bookings.ts` - server actions
- `supabase/functions/expire-pending-bookings/index.ts` - edge function

### Secondary (MEDIUM confidence)
- CLAUDE.md booking status transitions table (may be aspirational vs. implemented)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all libraries already in use, no new deps needed
- Architecture: HIGH - patterns already implemented, just need hardening
- Pitfalls: HIGH - identified by direct code review of existing implementation

**Research date:** 2026-02-22
**Valid until:** 2026-03-22 (stable domain, no external dependency changes)
