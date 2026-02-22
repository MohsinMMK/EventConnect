# AGENT and CLAUDE Operating Guide

This document is the shared operating contract for AI coding assistants working in this repository.

**Last updated:** February 22, 2026
**Version:** 2.2.0

---

## Mirror Contract

- `AGENT.md` and `CLAUDE.md` must contain identical content.
- If either file is edited, the newer one is the source of truth.
- Run `bun run docs:sync` to copy the newer file into the older file.
- Run `bun run docs:sync:watch` to keep both files synchronized continuously.

---

## Project Overview

### Product: EventConnect

A **request-to-book event services marketplace** connecting customers with event vendors (venues, caterers, decorators, photographers, etc.) for weddings, corporate events, birthdays, and other celebrations.

### Core Business Loop

1. **Customer** creates an event with requirements (date, location, guest count)
2. **Customer** browses vendors and submits booking requests
3. **Vendor** receives request and has **12 hours** to respond (accept/decline)
4. **Customer** pays once vendor accepts
5. **Double-blind reviews** are revealed after event completion

### Key Domain Entities

| Entity | Description |
|--------|-------------|
| `Event` | Customer's event requirements (WEDDING, CORPORATE, BIRTHDAY, etc.) |
| `Booking` | Request-to-book transaction between customer and vendor |
| `Vendor` | Service provider profile with business details, availability, pricing |
| `Penalty` | Financial penalty ledger entry for vendor violations |
| `Payout` | Vendor payment record with Stripe Connect integration |
| `Message` | Booking-scoped chat between customer and vendor |
| `Refund` | Customer refund record with tier-based calculations |

---

## Technology Stack

### Core Framework

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 16.1.x | App Router, React framework |
| React | 19.2.x | UI library |
| TypeScript | 5.9.x (strict) | Type safety |
| Tailwind CSS | 4.1.x | Utility-first styling |
| Bun | Latest | Package manager, runtime |

### State Management

- **Client State:** Zustand (Event Cart persistence)
- **Server State:** TanStack Query v5 (caching, mutations)
- **URL State:** Next.js navigation with query params

### Backend & Data

- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth with RLS policies
- **Real-time:** Supabase Realtime (subscriptions)
- **Edge Functions:** Deno runtime for cron jobs

### Payments

- **Primary:** Razorpay (UPI, cards, netbanking, wallets — Indian market)
- **Fallback:** Stripe Connect (international cards)
- **Architecture:** Gateway abstraction (`PaymentGateway` interface) with factory pattern
- **Features:** Split payments, transfers, refunds, Route linked accounts (Razorpay), Express onboarding (Stripe)
- **Webhooks:** `/api/webhooks/razorpay`, `/api/webhooks/stripe`

### Observability

- **Error Tracking:** Sentry
- **Analytics:** PostHog
- **Logging:** Structured JSON logging (Pino)
- **Metrics:** Custom metrics endpoint at `/api/metrics`

---

## Project Structure

```
D:\EventConnect
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # Auth route group (login, signup, forgot-password)
│   │   ├── (customer)/         # Customer routes (explore, my-events)
│   │   ├── admin/              # Admin routes (dashboard, disputes)
│   │   ├── auth/               # Auth routes (callback for code exchange)
│   │   ├── api/                # API routes (webhooks, health, metrics)
│   │   ├── vendor/             # Vendor routes (dashboard, bookings, earnings)
│   │   ├── globals.css         # Global styles
│   │   ├── layout.tsx          # Root layout
│   │   ├── not-found.tsx       # 404 page
│   │   └── page.tsx            # Home page
│   ├── components/
│   │   ├── ui/                 # shadcn/ui components (Button, Card, etc.)
│   │   ├── shared/             # Shared components (AppHeader, SkipLink)
│   │   ├── analytics/          # Analytics provider, ErrorBoundary
│   │   └── features/           # Feature-specific components
│   ├── features/               # Feature modules
│   │   ├── vendor/
│   │   ├── customer/
│   │   └── admin/
│   ├── hooks/                  # Custom React hooks
│   ├── lib/
│   │   ├── supabase/           # Supabase clients (browser, server, middleware)
│   │   ├── validation/         # Zod schemas
│   │   ├── observability/      # Logging, analytics, error tracking
│   │   ├── utils.ts            # Utility functions (cn helper)
│   │   ├── constants.ts        # Domain constants
│   │   └── env.ts              # Environment variable handling
│   ├── services/               # Business logic layer
│   │   ├── admin.ts            # Admin server actions
│   │   ├── admin-types.ts      # Admin type definitions
│   │   ├── stripe.ts           # Stripe integration
│   │   ├── reviews.ts          # Review system
│   │   └── ...
│   ├── stores/                 # Zustand stores
│   ├── types/                  # TypeScript type definitions
│   └── tests/                  # Test utilities, setup
├── docs/                       # Documentation
│   ├── IMPLEMENTATION_PHASES.md
│   ├── SHARED_PATTERNS.md
│   ├── API_CONTRACTS.md
│   └── ...
├── supabase/
│   ├── migrations/             # Database migrations
│   └── functions/              # Edge functions
├── .env                        # Environment variables (build)
├── .env.example                # Environment template
├── next.config.ts              # Next.js configuration
├── tsconfig.json               # TypeScript configuration
├── AGENT.md                    # This file
└── CLAUDE.md                   # Mirror of this file
```

---

## Route Architecture

### Customer Routes

| Route | Purpose |
|-------|---------|
| `/` | Landing page |
| `/explore` | Browse vendors with filters |
| `/explore/[vendorId]` | Vendor detail page |
| `/my-events` | Customer's events list |
| `/my-events/[eventId]` | Event detail with bookings |
| `/messages/[bookingId]` | Booking-scoped messaging |
| `/cart` | Event cart for multi-vendor checkout |
| `/customer/templates` | Saved event templates |
| `/settings/notifications` | Notification preferences |

### Vendor Routes

| Route | Purpose |
|-------|---------|
| `/vendor/dashboard` | Vendor analytics overview |
| `/vendor/bookings/[bookingId]` | Booking management |
| `/vendor/availability` | Calendar and slot management |
| `/vendor/earnings` | Payout history and reports |
| `/vendor/analytics` | Performance metrics |
| `/vendor/onboarding` | Payment gateway onboarding (Razorpay/Stripe) |

### Admin Routes

| Route | Purpose |
|-------|---------|
| `/admin/dashboard` | Admin metrics overview |
| `/admin/disputes` | Dispute resolution workbench |
| `/admin/disputes/[disputeId]` | Individual dispute case |

### Auth Routes

| Route | Purpose |
|-------|---------|
| `/login` | Sign in (redirects by role after success) |
| `/signup` | Create account (CUSTOMER or VENDOR role) |
| `/forgot-password` | Password reset request |
| `/reset-password` | Password reset confirmation |
| `/auth/callback` | Supabase auth code exchange (email confirm, password reset) |
| `/unauthorized` | Access denied page for wrong-role access |

---

## Engineering Rules

### Code Organization

1. **Prefer typed service layers** over inline fetch logic
2. **Keep UI components focused and composable** (single responsibility)
3. **Validate mutation payloads** with Zod schemas (client and server)
4. **Keep domain constants centralized** in `src/lib/constants.ts`
5. **Maintain masking/privacy** for pre-payment contact details
6. **Keep cancellation flows explicit** and friction-protected

### Server Actions ("use server")

- **Never export types** from "use server" files (Next.js 16 restriction)
- Use separate `*-types.ts` files for type definitions
- Always validate inputs with Zod before processing
- Return consistent `{ success, data?, error? }` shape
- Use `revalidatePath()` for cache invalidation

### TypeScript Strict Mode

The project uses TypeScript 5.9 with **strict mode enabled**. Common patterns:

```typescript
// Supabase relation type casting (relations return arrays)
const eventDate = new Date(
  ((booking.event as unknown) as { event_date: string }).event_date)
);

// JSON field casting
const metadata = (row.metadata as unknown) as BookingMetadata;

// Link href casting (RouteImpl strictness)
<Link href={"/path" as any}>...</Link>
```

### React Server Components

- Server Components are the default
- Add `"use client"` only when using:
  - React hooks (useState, useEffect, etc.)
  - Browser APIs (window, document, localStorage)
  - Event handlers (onClick, onSubmit, etc.)
  - Context providers

### Suspense Boundaries

Components using these hooks must be wrapped in `<Suspense>`:
- `useSearchParams()`
- `usePathname()` (when used with search params)

```tsx
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ComponentUsingSearchParams />
    </Suspense>
  );
}
```

---

## Data and State Constraints

### Booking Status Transitions

| Current | Can Transition To |
|---------|-------------------|
| `PENDING` | `ACCEPTED`, `DECLINED`, `EXPIRED`, `CANCELLED` |
| `ACCEPTED` | `PAID`, `CANCELLED`, `DISPUTED` |
| `PAID` | `COMPLETED`, `CANCELLED`, `DISPUTED` |
| `DISPUTED` | `RESOLVED`, `CLOSED` |

### 12-Hour Expiration Rule

- Vendor must respond within **12 hours** of request sent
- Enforced server-side via `expires_at` timestamp
- Client timer is display-only (not authoritative)

### Penalty System

- Penalties are **ledger entries**, not immediate charges
- Deducted from future vendor payouts
- Maximum debt threshold: ₹50,000 (configurable)

### Refund Tiers

| Cancellation Time | Customer Refund | Vendor Penalty |
|-------------------|-----------------|----------------|
| Within 24h of booking | 100% | None |
| 24h-48h before event | 50% | 15% of booking |
| < 48h before event | 25% | 25% of booking |
| No-show | 0% | 50% of booking |

---

## Build System

### Commands

```bash
# Install dependencies
bun install

# Development server (Turbopack)
bun run dev

# Production build
bun run build

# Linting
bun run lint

# Type checking
bun run typecheck

# Run tests
bun run test

# Sync AGENT.md ↔ CLAUDE.md
bun run docs:sync
bun run docs:sync:watch
```

### Environment Variables

Required for build:

```env
# Supabase (Required)
NEXT_PUBLIC_SUPABASE_URL=https://...
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Stripe (Required for payments)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Razorpay (Required for payments — primary gateway)
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_WEBHOOK_SECRET=...

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
PLATFORM_FEE_PERCENT=12
VENDOR_CANCELLATION_PENALTY_PERCENT=15
MAX_VENDOR_DEBT_INR=50000
```

### Build Fixes Applied (v2.0)

| Issue | Fix Location | Description |
|-------|--------------|-------------|
| Type exports from "use server" | `admin-types.ts` | Moved types to separate file |
| Supabase relation types | `reviews.ts` | Added `as unknown as` casts |
| Stripe lazy init | `stripe.ts` | Proxy pattern for build-time |
| useSearchParams | `layout.tsx`, `login/page.tsx` | Wrapped in Suspense |
| Button onClick | `button.tsx` | Added "use client" |
| not-found onClick | `not-found.tsx` | Added "use client" |
| Duplicate vi import | `tests/utils.ts` | Consolidated imports |
| Stripe API version | `stripe.ts` | Updated to 2026-01-28.clover |

### Auth/RBAC Fixes Applied (v2.1 — Phase 3)

| Issue | Fix Location | Description |
|-------|--------------|-------------|
| Middleware matches all routes as public | `middleware.ts` | `"/"` exact match instead of `startsWith` |
| signIn doesn't return role | `(auth)/actions.ts` | Added `role`, `onboardingCompleted` to result |
| signUp admin cleanup fails silently | `(auth)/actions.ts` | Removed `auth.admin.deleteUser()` (needs service role) |
| stripe-connect missing import | `stripe-connect.ts` | Added `getVendorByUserId` import |
| stripe-connect wrong data source | `stripe-connect.ts` | Fetch `vendor_profiles` row instead of `users` row |
| Hardcoded vendor email | `onboarding/page.tsx` | Fetch real email via `getCurrentUser()` |
| KYC upload not wired | `onboarding/page.tsx` | Call `uploadKYCFile()` during `handleSubmit` |
| Vendor layout empty redirect | `(vendor)/layout.tsx` | Added `redirect("/vendor/onboarding")` |
| Missing Alert component | `components/ui/alert.tsx` | Added shadcn/ui Alert + `class-variance-authority` dep |

### Payment Gateway (v2.2 — Phase 4)

| Change | Location | Description |
|--------|----------|-------------|
| Gateway abstraction | `payment-gateway-types.ts` | `PaymentGateway` interface for Razorpay + Stripe |
| Stripe adapter | `stripe-gateway.ts` | Wraps existing `stripe.ts` behind interface |
| Razorpay client | `razorpay.ts` | Lazy-init Proxy pattern, HMAC signature verification |
| Razorpay adapter | `razorpay-gateway.ts` | Implements `PaymentGateway` for Razorpay |
| Gateway factory | `gateway-factory.ts` | `getPaymentGateway()`, `resolveGatewayType()` |
| Payment orchestrator | `payment-orchestrator.ts` | Shared `processPaymentSuccess()` for both webhooks |
| Razorpay webhook | `api/webhooks/razorpay/route.ts` | HMAC verification, payment/refund handling |
| Refund tiers fixed | `payments.ts`, `constants.ts` | Aligned to spec: 24h/48h thresholds |
| Vendor debt cap | `ledger.ts` | ₹50,000 max outstanding penalty enforcement |
| Broken checkout deleted | `api/checkout/route.ts` | Was USD, 10% fee, wrong redirects |
| Onboarding dual gateway | `vendor/onboarding/page.tsx` | Razorpay (Recommended) + Stripe (International) |

---

## Definition of Done

- [ ] `bun run lint` passes
- [ ] `bun run typecheck` passes
- [ ] `bun run build` succeeds
- [ ] Role routes do not collide
- [ ] No broken imports
- [ ] AGENT and CLAUDE docs remain mirrored
- [ ] Behavior-sensitive changes include updated docs

---

## Development Roadmap Source of Truth

- **Canonical phase plan:** `docs/IMPLEMENTATION_PHASES.md`
- **Shared patterns:** `docs/SHARED_PATTERNS.md`
- **API contracts:** `docs/API_CONTRACTS.md`

Treat scaffolded UI as non-production until data/auth/payment/realtime integrations are complete.

Prioritize work in roadmap order (Phase 1 through Phase 10) unless explicitly overridden.

---

## Quick Reference

### Supabase Client Selection

| Context | Import | Usage |
|---------|--------|-------|
| Client Component | `getBrowserClient()` | Realtime, user actions |
| Server Component | `createSupabaseServerClient()` | Data fetching |
| Server Action | `createSupabaseServerClient()` | Mutations |
| Middleware | `createServerClient` | Route protection |

### Error Handling Pattern

```typescript
// Service layer
return { data: result, error: null };  // success
return { data: null, error: { code, message, phase } };  // failure

// Server action
return { success: true, data };  // success
return { success: false, error };  // failure
```

### Toast Notifications

```typescript
import { toast } from "sonner";

toast.success("Operation completed");
toast.error("Something went wrong");
toast.promise(promise, {
  loading: "Processing...",
  success: "Done!",
  error: "Failed",
});
```

---

*End of AGENT.md/CLAUDE.md Operating Guide*
