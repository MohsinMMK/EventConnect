---
phase: 02-booking-engine
plan: 01
subsystem: database
tags: [postgres, plpgsql, state-machine, pg_cron, booking]

requires:
  - phase: 01-foundation
    provides: bookings table, transition_booking_status, submit_booking_request, expire_pending_bookings functions
provides:
  - Duplicate event+vendor detection in submit_booking_request
  - CUSTOMER_CANCELLED transition from PENDING state
  - REJECTED reliability decrement (-0.05) in transition function
  - EXPIRED_12H reliability decrement (-0.1) centralized in transition function (no double-decrement)
  - System user for cron actor
  - pg_cron schedule for expire_pending_bookings
  - Partial unique index on active event+vendor bookings
affects: [booking-api, vendor-dashboard, customer-bookings]

tech-stack:
  added: []
  patterns: [centralized-reliability-decrement-in-transition, partial-unique-index-for-business-rules]

key-files:
  created:
    - supabase/migrations/20260222_phase2_booking_hardening.sql
  modified: []

key-decisions:
  - "Reliability decrements centralized in transition_booking_status to prevent double-decrement from expire_pending_bookings"
  - "REJECTED = -0.05 (conscious decision, less severe than ghosting at -0.1)"
  - "pg_cron wrapped in exception handler for environments without the extension"

patterns-established:
  - "Centralized side-effects: All reliability score changes happen in transition_booking_status, not in callers"
  - "Partial unique index pattern for business-rule uniqueness constraints"

requirements-completed: [BOOK-03, BOOK-04, BOOK-05, BOOK-06, BOOK-07]

duration: 1min
completed: 2026-02-22
---

# Phase 2 Plan 1: Booking Engine Hardening Summary

**PostgreSQL booking state machine hardened with duplicate event+vendor detection, CUSTOMER_CANCELLED from PENDING, centralized reliability decrements, system user seed, and pg_cron scheduling**

## Performance

- **Duration:** 1 min
- **Started:** 2026-02-22T05:46:57Z
- **Completed:** 2026-02-22T05:47:46Z
- **Tasks:** 1
- **Files modified:** 1

## Accomplishments
- Duplicate event+vendor detection prevents multiple active bookings for same pair (function check + partial unique index)
- CUSTOMER_CANCELLED now valid from PENDING, allowing customers to cancel before vendor responds
- Reliability decrements centralized in transition_booking_status (REJECTED -0.05, EXPIRED_12H -0.1), removing double-decrement from expire_pending_bookings
- System user seeded for cron actor FK integrity
- pg_cron schedule configured with graceful fallback

## Task Commits

Each task was committed atomically:

1. **Task 1: Patch state machine functions** - `64252f0` (feat)

## Files Created/Modified
- `supabase/migrations/20260222_phase2_booking_hardening.sql` - All 6 hardening patches in a single additive migration

## Decisions Made
- Centralized reliability decrements in transition function to avoid double-decrement bug
- REJECTED penalty set to 0.05 (less severe than EXPIRED_12H at 0.1, since vendor made a conscious decision)
- pg_cron wrapped in EXCEPTION block for portability across Supabase plans

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- DB-level state machine is now complete and deterministic
- Ready for TypeScript layer hardening (legacy bypass removal, optimistic locking in client)

---
*Phase: 02-booking-engine*
*Completed: 2026-02-22*
