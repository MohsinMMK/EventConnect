---
phase: 02-booking-engine
plan: 02
subsystem: api
tags: [typescript, state-machine, booking, server-actions, optimistic-locking]

requires:
  - phase: 02-booking-engine
    provides: Patched SQL state machine with CUSTOMER_CANCELLED, duplicate detection, centralized reliability decrements
provides:
  - Legacy bypass removed from updateBookingStatus (always routes through RPC)
  - TypeScript state machine aligned with SQL (CUSTOMER_CANCELLED from PENDING)
  - Version parameter on transitionBookingStatus for optimistic locking
  - Duplicate booking errors surfaced to users in server actions
  - All callers migrated from legacy updateBookingStatus to transitionBookingStatus
affects: [checkout-flow, vendor-dashboard, customer-bookings, stripe-webhook]

tech-stack:
  added: []
  patterns: [no-bypass-state-machine, system-actor-for-webhooks]

key-files:
  created: []
  modified:
    - src/services/bookings.ts
    - src/services/booking-state-machine.ts
    - src/app/actions/bookings.ts
    - src/app/(vendor)/actions/respond-to-request.ts
    - src/app/(vendor)/actions/cancel-accepted.ts
    - src/app/(customer)/actions/cancel-booking.ts

key-decisions:
  - "updateBookingStatus kept as deprecated thin wrapper requiring actorId, not removed, to avoid breaking unknown callers"
  - "updateBookingPaymentDetails uses system actor UUID for Stripe webhook transitions"
  - "All vendor/customer action files migrated to transitionBookingStatus with authenticated user.id"

patterns-established:
  - "No raw status UPDATE: every status change must go through transitionBookingStatus -> RPC"
  - "System actor (00000000-0000-0000-0000-000000000000) used for automated/webhook transitions"

requirements-completed: [BOOK-01, BOOK-02, BOOK-05, BOOK-06]

duration: 26min
completed: 2026-02-22
---

# Phase 2 Plan 2: Booking Service Hardening Summary

**TypeScript booking service hardened: legacy bypass removed, state machine aligned with SQL, version-aware transitions, and duplicate booking errors surfaced to users**

## Performance

- **Duration:** 26 min
- **Started:** 2026-02-22T06:03:36Z
- **Completed:** 2026-02-22T06:29:13Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Removed dangerous legacy bypass path in updateBookingStatus that allowed raw UPDATEs without state machine validation
- Aligned TypeScript VALID_TRANSITIONS with SQL: added CUSTOMER_CANCELLED from PENDING, CUSTOMER_CANCEL_PENDING trigger, and transition reason
- Added version parameter to transitionBookingStatus for future optimistic locking support
- Rewrote markBookingAsPaid and updateBookingPaymentDetails to use state machine for status changes
- Migrated all callers (vendor accept/reject, customer cancel, vendor cancel-accepted) from legacy to transitionBookingStatus with proper actorId
- Server actions now surface duplicate booking errors with user-friendly messages
- Added customer-facing revalidatePath in updateBookingStatusAction

## Task Commits

Each task was committed atomically:

1. **Task 1: Remove legacy bypass and add version-aware transitions** - `ab1e6a5` (feat)
2. **Task 2: Update server actions with error handling and revalidation** - `23d18d0` (feat)

## Files Created/Modified
- `src/services/booking-state-machine.ts` - Added CUSTOMER_CANCELLED from PENDING, new trigger, transition reason
- `src/services/bookings.ts` - Removed legacy bypass, added version param, rewrote markBookingAsPaid and updateBookingPaymentDetails
- `src/app/actions/bookings.ts` - Removed dead createBookingAction, added duplicate handling, customer revalidation paths
- `src/app/(vendor)/actions/respond-to-request.ts` - Migrated to transitionBookingStatus with user.id
- `src/app/(vendor)/actions/cancel-accepted.ts` - Migrated to transitionBookingStatus with user.id
- `src/app/(customer)/actions/cancel-booking.ts` - Migrated to transitionBookingStatus with user.id
- `src/tests/integration/respond-to-request.test.ts` - Updated mocks for new API
- `src/tests/integration/cancel-booking.test.ts` - Updated mocks for new API
- `src/services/bookings.test.ts` - Updated test for new updateBookingStatus signature

## Decisions Made
- Kept updateBookingStatus as a deprecated thin wrapper (requires actorId) rather than removing it, to avoid breaking unknown callers
- Used system actor UUID (00000000-0000-0000-0000-000000000000) for Stripe webhook transitions via updateBookingPaymentDetails
- Migrated all 3 caller files to use transitionBookingStatus directly with authenticated user.id from getServerUser

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Updated all callers of legacy updateBookingStatus**
- **Found during:** Task 1 (legacy bypass removal)
- **Issue:** 3 action files (respond-to-request, cancel-booking, cancel-accepted) called updateBookingStatus with old signature (no actorId or options object)
- **Fix:** Migrated all callers to use transitionBookingStatus directly with getServerUser().id
- **Files modified:** src/app/(vendor)/actions/respond-to-request.ts, src/app/(customer)/actions/cancel-booking.ts, src/app/(vendor)/actions/cancel-accepted.ts
- **Verification:** bun run typecheck passes with no new errors
- **Committed in:** ab1e6a5 (Task 1 commit)

**2. [Rule 1 - Bug] Updated test mocks for new API signatures**
- **Found during:** Task 1 (signature changes)
- **Issue:** Integration tests mocked old updateBookingStatus; unit test used old options-object signature
- **Fix:** Updated all test mocks to use transitionBookingStatus and new return shape
- **Files modified:** src/tests/integration/respond-to-request.test.ts, src/tests/integration/cancel-booking.test.ts, src/services/bookings.test.ts
- **Committed in:** ab1e6a5 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both auto-fixes necessary for correctness after signature change. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- TypeScript and SQL state machines are now fully aligned
- No code path bypasses the RPC state machine for status changes
- Ready for Phase 2 Plan 3 (if any) or Phase 3

---
*Phase: 02-booking-engine*
*Completed: 2026-02-22*
