# EventConnect

## What This Is

A request-to-book event services marketplace connecting customers with event vendors (venues, caterers, decorators, photographers, etc.) for weddings, corporate events, birthdays, and other celebrations. Customers create events, browse vendors, and submit booking requests. Vendors respond within 12 hours, and payment flows through Stripe Connect with platform fees.

## Core Value

Customers can reliably find, request, and pay event vendors through a trust-verified marketplace with enforced response times and transparent pricing.

## Requirements

### Validated

- ✓ UI scaffolding for all role routes (customer, vendor, admin) — Phase 0
- ✓ Next.js 16 App Router with TypeScript 5.9 strict mode — Phase 0
- ✓ Supabase-backed services for all domain entities (vendors, events, bookings, messaging, reviews, payments, admin, ledger, notifications, recommendations, analytics, experiments, referrals, templates) — Phase 1
- ✓ Database schema with 5 migrations, RLS policies, indexes — Phase 1
- ✓ All server actions authenticated with role guards — Phase 1
- ✓ Repository utility layer with typed error handling — Phase 1

### Active

- [ ] Booking state machine with deterministic transitions and audit trail
- [ ] 12-hour expiry enforcement via server-side cron
- [ ] Real Supabase auth flows (login, signup, password reset, session refresh)
- [ ] Role-based route access control (middleware/proxy)
- [ ] Vendor onboarding (KYC + SLA acceptance)
- [ ] Stripe Connect marketplace payments (intents, transfers, fees, webhooks)
- [ ] Penalty/refund/payout ledger with transactional consistency
- [ ] Realtime messaging with Supabase channels
- [ ] Contact reveal gating on payment status
- [ ] Double-blind review system
- [ ] Admin dispute resolution workbench with audit trails
- [ ] Test suites (unit, integration, e2e)
- [ ] CI pipeline with quality gates
- [ ] Security hardening (rate limiting, input sanitization)
- [ ] Performance optimization (LCP/TTI budgets)
- [ ] WCAG 2.1 AA accessibility
- [ ] SEO for vendor pages
- [ ] Observability (structured logging, metrics, alerting)
- [ ] Growth features (notifications, templates, recommendations, referrals)

### Out of Scope

- Mobile native apps — web-first strategy
- Multi-currency support — INR only for v1
- Vendor self-service plan tiers — single tier for v1
- AI-powered vendor matching — manual browse for v1

## Context

- **Stack:** Next.js 16.1.x, React 19.2.x, TypeScript 5.9 strict, Tailwind 4.1.x, Supabase (PostgreSQL + Auth + Realtime), Stripe Connect, Bun
- **State management:** Zustand (client), TanStack Query v5 (server), URL state via Next.js
- **UI:** shadcn/ui components with Tailwind
- **Observability:** Sentry (errors), PostHog (analytics), Pino (logging)
- **Current state:** Phase 0 (scaffolding) and Phase 1 (data layer) complete. All services wired to Supabase. No mock data. 14 service files, 16 server action files, 5 DB migrations.
- **Existing booking RPCs:** `submit_booking_request` and `transition_booking_status` PostgreSQL functions exist but need state machine enforcement hardening
- **Existing audit table:** `booking_transition_logs` with `from_status`, `to_status`, `actor_id`, `actor_role`

## Constraints

- **Tech stack:** Next.js 16 + Supabase + Stripe Connect — already established, no changes
- **Currency:** INR (Indian Rupees) — all pricing in INR
- **Platform fee:** 12% on all transactions
- **Vendor response window:** 12 hours from booking request
- **Penalty thresholds:** Max vendor debt ₹50,000
- **Refund tiers:** 100% within 24h, 50% 24-48h, 25% <48h before event, 0% no-show
- **TypeScript:** Strict mode, no `any` except for known Link href casting

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Supabase over Firebase | PostgreSQL with RLS, better for relational data | ✓ Good |
| Stripe Connect Express | Fastest vendor onboarding, marketplace features | — Pending |
| Request-to-book model | Quality control over instant booking | ✓ Good |
| Server Components default | Better performance, less client JS | ✓ Good |
| 12-hour response window | Balance vendor flexibility with customer urgency | — Pending |
| Double-blind reviews | Prevent review retaliation | — Pending |

---
*Last updated: 2026-02-22 after GSD initialization*
