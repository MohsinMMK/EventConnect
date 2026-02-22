# Roadmap: EventConnect

## Overview

EventConnect progresses from a scaffolded, data-connected application (Phases 0-1, complete) through core transactional features (booking engine, auth, payments) into trust and communication layers (messaging, privacy, admin), then hardening (quality, performance, observability), and finally growth features. Each phase delivers a complete, verifiable capability.

## Phases

**Phase Numbering:**
- Integer phases (2, 3, 4...): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)
- Phases 0-1: Complete (foundation and data layer)

Decimal phases appear between their surrounding integers in numeric order.

<details>
<summary>Completed: Phase 0 (Foundation) and Phase 1 (Data Layer)</summary>

- [x] **Phase 0: Technical Foundation** - Project scaffolding, build system, UI shells for all routes
- [x] **Phase 1: Real Data Layer** - All services Supabase-backed, migrations, RLS, server actions with role guards

</details>

- [x] **Phase 2: Booking Engine** - Deterministic booking state machine with expiry enforcement and audit trail (completed 2026-02-22)
- [ ] **Phase 3: Auth, RBAC, and Onboarding** - Real auth flows, role-based route protection, vendor onboarding
- [ ] **Phase 4: Payments and Financial Ledger** - Stripe Connect payments, refund tiers, penalty ledger, payouts
- [ ] **Phase 5: Messaging, Privacy, and Trust** - Realtime chat, contact masking, double-blind reviews
- [ ] **Phase 6: Admin Operations** - Dispute resolution, platform metrics, vendor management, audit trails
- [ ] **Phase 7: Quality and Security** - Test suites, CI pipeline, rate limiting, input sanitization
- [ ] **Phase 8: Performance, Accessibility, and SEO** - Core Web Vitals, WCAG 2.1 AA, vendor page SEO
- [ ] **Phase 9: Observability and Launch Readiness** - Structured logging, error tracking, analytics, health checks
- [ ] **Phase 10: Growth Features** - Notifications, templates, vendor analytics, referrals

## Phase Details

### Phase 2: Booking Engine
**Goal**: Bookings follow deterministic state transitions with full audit trail and automated expiry
**Depends on**: Phase 1 (data layer complete)
**Requirements**: BOOK-01, BOOK-02, BOOK-03, BOOK-04, BOOK-05, BOOK-06, BOOK-07
**Success Criteria** (what must be TRUE):
  1. Booking status can only change through valid transitions (e.g., PENDING to ACCEPTED but not PENDING to COMPLETED)
  2. Every booking status change is recorded with who did it, when, and from/to status
  3. A booking left unanswered for 12 hours automatically moves to EXPIRED
  4. Submitting a duplicate booking request for the same event+vendor is rejected with a clear message
  5. Two simultaneous updates to the same booking do not corrupt its state
**Plans:** 2/2 plans complete

Plans:
- [ ] 02-01-PLAN.md — DB hardening: duplicate detection, missing transitions, reliability decrements, system user, pg_cron
- [ ] 02-02-PLAN.md — TypeScript hardening: remove legacy bypass, align state machine, version-aware transitions

### Phase 3: Auth, RBAC, and Onboarding
**Goal**: Users can securely access their accounts, routes are protected by role, and vendors can onboard
**Depends on**: Phase 1
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, RBAC-01, RBAC-02, RBAC-03, RBAC-04, RBAC-05, ONBD-01, ONBD-02, ONBD-03, ONBD-04
**Success Criteria** (what must be TRUE):
  1. User can sign up, log in, log out, and reset password through working UI flows
  2. Sessions persist across browser refresh and auto-renew before expiry
  3. Visiting a vendor route as a customer redirects to login with return URL preserved
  4. Vendor can complete Stripe Connect onboarding and accept SLA terms before receiving bookings
  5. Server actions reject mutations from callers without the required role
**Plans**: TBD

### Phase 4: Payments and Financial Ledger
**Goal**: Money flows correctly through the marketplace -- customers pay, platform takes fees, vendors get paid, refunds and penalties are tracked
**Depends on**: Phase 2, Phase 3 (booking engine + auth + onboarding)
**Requirements**: PAY-01, PAY-02, PAY-03, PAY-04, PAY-05, REFN-01, REFN-02, REFN-03, REFN-04, REFN-05, REFN-06
**Success Criteria** (what must be TRUE):
  1. Customer can pay for an accepted booking and 12% platform fee is collected automatically
  2. Vendor receives payout via Stripe Connect after event completion
  3. Cancellation refunds follow the tiered schedule (100%/50%/25%/0%) based on timing
  4. Vendor penalties are recorded as ledger entries and deducted from future payouts, capped at 50,000 INR
  5. A failed Stripe payment does not leave the booking in an inconsistent state
**Plans**: TBD

### Phase 5: Messaging, Privacy, and Trust
**Goal**: Customers and vendors can communicate in real time within booking context, with privacy protections and fair reviews
**Depends on**: Phase 2, Phase 3 (bookings + auth)
**Requirements**: MSG-01, MSG-02, MSG-03, MSG-04, PRIV-01, PRIV-02, PRIV-03, PRIV-04
**Success Criteria** (what must be TRUE):
  1. Customer and vendor can exchange messages in real time within a booking, with messages persisting across sessions
  2. Read receipts show when the other party has seen a message
  3. Vendor contact details are hidden until the booking is in PAID status
  4. Reviews from both parties are hidden until both have submitted (double-blind reveal)
**Plans**: TBD

### Phase 6: Admin Operations
**Goal**: Platform administrators can monitor, intervene, and audit all marketplace activity
**Depends on**: Phase 4 (payments/penalties exist to manage)
**Requirements**: ADMN-01, ADMN-02, ADMN-03, ADMN-04, ADMN-05
**Success Criteria** (what must be TRUE):
  1. Admin can view a dashboard showing platform-wide booking, revenue, and vendor metrics
  2. Admin can resolve disputed bookings through a structured workflow
  3. Admin can waive vendor penalties or suspend vendors, with mandatory reason capture
  4. Every admin action is recorded in an immutable audit trail
**Plans**: TBD

### Phase 7: Quality and Security
**Goal**: The application is tested, hardened, and gated by CI
**Depends on**: Phases 2-6 (features exist to test and secure)
**Requirements**: QUAL-01, QUAL-02, QUAL-03, QUAL-04
**Success Criteria** (what must be TRUE):
  1. Integration tests cover the booking submission, payment, and refund flows end-to-end
  2. Rapid-fire booking submissions and login attempts are rate-limited
  3. User-submitted text is sanitized before storage and display
  4. CI pipeline runs lint, typecheck, tests, and build on every push
**Plans**: TBD

### Phase 8: Performance, Accessibility, and SEO
**Goal**: The application is fast, accessible, and discoverable
**Depends on**: Phase 7 (quality baseline established)
**Requirements**: PERF-01, PERF-02, PERF-03
**Success Criteria** (what must be TRUE):
  1. Explore page and vendor profile pages load with LCP under 2.5 seconds
  2. All public pages pass WCAG 2.1 AA audit (keyboard nav, screen reader, contrast)
  3. Vendor profile pages have proper meta tags, Open Graph data, and structured data for search engines
**Plans**: TBD

### Phase 9: Observability and Launch Readiness
**Goal**: The application is observable, debuggable, and ready for production traffic
**Depends on**: Phase 7 (CI pipeline in place)
**Requirements**: OBS-01, OBS-02, OBS-03, OBS-04
**Success Criteria** (what must be TRUE):
  1. Application logs are structured JSON via Pino with request context
  2. Unhandled errors are captured and reported to Sentry with stack traces
  3. Key user actions (signup, booking, payment) fire PostHog analytics events
  4. /api/health returns 200 with dependency status checks
**Plans**: TBD

### Phase 10: Growth Features
**Goal**: The platform has engagement and acquisition loops to grow beyond launch
**Depends on**: Phase 4 (payments working), Phase 5 (messaging working)
**Requirements**: GROW-01, GROW-02, GROW-03, GROW-04
**Success Criteria** (what must be TRUE):
  1. Users receive push notifications when booking status changes
  2. Customers can create events from pre-built templates for common event types
  3. Vendors can view an analytics dashboard showing their performance metrics
  4. Customers can share referral codes and both parties receive credit on successful referral
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 2 -> 2.1 -> 2.2 -> 3 -> ... -> 10

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 0. Technical Foundation | - | Complete | 2026-02-22 |
| 1. Real Data Layer | - | Complete | 2026-02-22 |
| 2. Booking Engine | 2/2 | Complete   | 2026-02-22 |
| 3. Auth, RBAC, and Onboarding | 0/TBD | Not started | - |
| 4. Payments and Financial Ledger | 0/TBD | Not started | - |
| 5. Messaging, Privacy, and Trust | 0/TBD | Not started | - |
| 6. Admin Operations | 0/TBD | Not started | - |
| 7. Quality and Security | 0/TBD | Not started | - |
| 8. Performance, Accessibility, and SEO | 0/TBD | Not started | - |
| 9. Observability and Launch Readiness | 0/TBD | Not started | - |
| 10. Growth Features | 0/TBD | Not started | - |
