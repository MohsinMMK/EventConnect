# Requirements: EventConnect

**Defined:** 2026-02-22
**Core Value:** Customers can reliably find, request, and pay event vendors through a trust-verified marketplace

## v1 Requirements

### Booking Engine (BOOK)

- [x] **BOOK-01**: Booking status transitions are enforced server-side via state machine (PENDING → ACCEPTED/DECLINED/EXPIRED/CANCELLED, ACCEPTED → PAID/CANCELLED/DISPUTED, etc.)
- [x] **BOOK-02**: Invalid status transitions are blocked and return clear error messages
- [x] **BOOK-03**: Every status transition is logged in `booking_transition_logs` with actor, role, and timestamp
- [x] **BOOK-04**: Vendor must respond within 12 hours or booking auto-expires via server-side cron
- [x] **BOOK-05**: Booking submission is idempotent — duplicate requests for same event+vendor are rejected
- [x] **BOOK-06**: Optimistic locking prevents race conditions on concurrent booking updates
- [x] **BOOK-07**: Vendor reliability score decrements on declined/expired/cancelled bookings

### Authentication (AUTH)

- [ ] **AUTH-01**: User can sign up with email and password via Supabase Auth
- [ ] **AUTH-02**: User can log in and session persists across browser refresh
- [ ] **AUTH-03**: User can log out from any page
- [ ] **AUTH-04**: User can request password reset via email link
- [ ] **AUTH-05**: User can reset password from email link
- [ ] **AUTH-06**: Session refresh happens automatically before expiry

### Authorization (RBAC)

- [ ] **RBAC-01**: Customer routes (/my-events, /explore, /cart) are only accessible to customers
- [ ] **RBAC-02**: Vendor routes (/vendor/*) are only accessible to vendors
- [ ] **RBAC-03**: Admin routes (/admin/*) are only accessible to admins
- [ ] **RBAC-04**: Unauthorized access redirects to login with return URL
- [ ] **RBAC-05**: Server actions validate caller role before executing mutations

### Vendor Onboarding (ONBD)

- [ ] **ONBD-01**: Vendor can complete Stripe Connect Express onboarding
- [ ] **ONBD-02**: Vendor must accept SLA terms before receiving bookings
- [ ] **ONBD-03**: Vendor onboarding status gates booking request eligibility
- [ ] **ONBD-04**: Admin can verify vendor profiles

### Payments (PAY)

- [ ] **PAY-01**: Customer can pay for accepted booking via Stripe payment intent
- [ ] **PAY-02**: Platform fee (12%) is collected as application fee on each payment
- [ ] **PAY-03**: Vendor receives payout via Stripe Connect transfer after event completion
- [ ] **PAY-04**: Stripe webhooks reconcile payment status with booking records
- [ ] **PAY-05**: Failed payments do not corrupt booking state

### Refunds & Penalties (REFN)

- [ ] **REFN-01**: Customer cancellation within 24h of booking gets 100% refund
- [ ] **REFN-02**: Customer cancellation 24-48h before event gets 50% refund, vendor gets 15% penalty
- [ ] **REFN-03**: Customer cancellation <48h before event gets 25% refund, vendor gets 25% penalty
- [ ] **REFN-04**: No-show results in 0% refund, vendor gets 50% penalty
- [ ] **REFN-05**: Penalties are ledger entries deducted from future payouts
- [ ] **REFN-06**: Maximum vendor debt threshold is ₹50,000

### Messaging (MSG)

- [x] **MSG-01**: Customer and vendor can exchange messages within a booking scope
- [x] **MSG-02**: Messages persist in database and sync across sessions
- [x] **MSG-03**: Real-time message delivery via Supabase Realtime channels
- [x] **MSG-04**: Read receipts track when messages are seen

### Privacy & Trust (PRIV)

- [x] **PRIV-01**: Vendor contact details are masked until booking is PAID
- [x] **PRIV-02**: Contact reveal only happens on PAID or COMPLETED status
- [x] **PRIV-03**: Reviews use double-blind reveal (both parties submit before either sees the other)
- [x] **PRIV-04**: Reviews are only available after event completion date

### Admin Operations (ADMN)

- [x] **ADMN-01**: Admin can view platform-wide metrics dashboard
- [x] **ADMN-02**: Admin can manage disputed bookings with resolution workflow
- [x] **ADMN-03**: Admin can waive vendor penalties with reason capture
- [x] **ADMN-04**: Admin can suspend/unsuspend vendors with reason capture
- [x] **ADMN-05**: All admin actions have immutable audit trail

### Quality & Security (QUAL)

- [ ] **QUAL-01**: Integration tests cover critical booking and payment flows
- [ ] **QUAL-02**: Rate limiting on booking submission and auth endpoints
- [ ] **QUAL-03**: Input sanitization on all user-submitted text fields
- [ ] **QUAL-04**: CI pipeline runs lint, typecheck, test, build

### Performance & UX (PERF)

- [ ] **PERF-01**: Core pages meet LCP < 2.5s target
- [ ] **PERF-02**: WCAG 2.1 AA compliance on all public pages
- [ ] **PERF-03**: SEO metadata on vendor profile pages

### Observability (OBS)

- [ ] **OBS-01**: Structured JSON logging via Pino
- [ ] **OBS-02**: Error tracking via Sentry
- [ ] **OBS-03**: Analytics events via PostHog
- [ ] **OBS-04**: Health check endpoint at /api/health

### Growth (GROW)

- [ ] **GROW-01**: Push notification infrastructure for booking status updates
- [ ] **GROW-02**: Event templates for common event types
- [ ] **GROW-03**: Vendor analytics dashboard with performance metrics
- [ ] **GROW-04**: Referral code system for customer acquisition

## v2 Requirements

### Enhanced Features
- **V2-01**: Multi-currency support beyond INR
- **V2-02**: AI-powered vendor recommendation engine
- **V2-03**: Vendor subscription tiers with premium features
- **V2-04**: Mobile native apps (iOS/Android)
- **V2-05**: Video call integration for vendor consultations
- **V2-06**: Bulk booking management for event planners

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile native apps | Web-first strategy, responsive design sufficient for v1 |
| Multi-currency | INR only for India market launch |
| AI vendor matching | Manual browse with filters sufficient for v1 |
| Vendor plan tiers | Single tier simplifies launch |
| Video calls | Text messaging covers v1 communication needs |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| BOOK-01 | Phase 2 | Complete |
| BOOK-02 | Phase 2 | Complete |
| BOOK-03 | Phase 2 | Complete |
| BOOK-04 | Phase 2 | Complete |
| BOOK-05 | Phase 2 | Complete |
| BOOK-06 | Phase 2 | Complete |
| BOOK-07 | Phase 2 | Complete |
| AUTH-01 | Phase 3 | Pending |
| AUTH-02 | Phase 3 | Pending |
| AUTH-03 | Phase 3 | Pending |
| AUTH-04 | Phase 3 | Pending |
| AUTH-05 | Phase 3 | Pending |
| AUTH-06 | Phase 3 | Pending |
| RBAC-01 | Phase 3 | Pending |
| RBAC-02 | Phase 3 | Pending |
| RBAC-03 | Phase 3 | Pending |
| RBAC-04 | Phase 3 | Pending |
| RBAC-05 | Phase 3 | Pending |
| ONBD-01 | Phase 3 | Pending |
| ONBD-02 | Phase 3 | Pending |
| ONBD-03 | Phase 3 | Pending |
| ONBD-04 | Phase 3 | Pending |
| PAY-01 | Phase 4 | Pending |
| PAY-02 | Phase 4 | Pending |
| PAY-03 | Phase 4 | Pending |
| PAY-04 | Phase 4 | Pending |
| PAY-05 | Phase 4 | Pending |
| REFN-01 | Phase 4 | Pending |
| REFN-02 | Phase 4 | Pending |
| REFN-03 | Phase 4 | Pending |
| REFN-04 | Phase 4 | Pending |
| REFN-05 | Phase 4 | Pending |
| REFN-06 | Phase 4 | Pending |
| MSG-01 | Phase 5 | Complete |
| MSG-02 | Phase 5 | Complete |
| MSG-03 | Phase 5 | Complete |
| MSG-04 | Phase 5 | Complete |
| PRIV-01 | Phase 5 | Complete |
| PRIV-02 | Phase 5 | Complete |
| PRIV-03 | Phase 5 | Complete |
| PRIV-04 | Phase 5 | Complete |
| ADMN-01 | Phase 6 | Complete |
| ADMN-02 | Phase 6 | Complete |
| ADMN-03 | Phase 6 | Complete |
| ADMN-04 | Phase 6 | Complete |
| ADMN-05 | Phase 6 | Complete |
| QUAL-01 | Phase 7 | Pending |
| QUAL-02 | Phase 7 | Pending |
| QUAL-03 | Phase 7 | Pending |
| QUAL-04 | Phase 7 | Pending |
| PERF-01 | Phase 8 | Pending |
| PERF-02 | Phase 8 | Pending |
| PERF-03 | Phase 8 | Pending |
| OBS-01 | Phase 9 | Pending |
| OBS-02 | Phase 9 | Pending |
| OBS-03 | Phase 9 | Pending |
| OBS-04 | Phase 9 | Pending |
| GROW-01 | Phase 10 | Pending |
| GROW-02 | Phase 10 | Pending |
| GROW-03 | Phase 10 | Pending |
| GROW-04 | Phase 10 | Pending |

**Coverage:**
- v1 requirements: 55 total
- Mapped to phases: 55
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-22*
*Last updated: 2026-02-22 after GSD initialization*
