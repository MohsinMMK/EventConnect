# EventConnect - Product Requirements Document (PRD)

> **"Rapido for Events"** — A Request-to-Book Event Services Marketplace

| Field | Detail |
|---|---|
| **Version** | 1.1 |
| **Date** | February 18, 2026 |
| **Author** | Principal Architect / Senior PM |
| **Status** | Draft for Stakeholder Review |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [User Personas](#2-user-personas)
3. [Core User Flows & "Rapido" Logic](#3-core-user-flows--rapido-logic)
4. [Financial Logic — "The Agreement"](#4-financial-logic--the-agreement)
5. [Privacy & Safety](#5-privacy--safety)
6. [My Bookings Dashboard — Card Stack Interface](#6-my-bookings-dashboard--card-stack-interface)
7. [Technical Architecture](#7-technical-architecture)
8. [Component Map — shadcn/ui](#8-component-map--shadcnui--custom-components)
9. [Non-Functional Requirements](#9-non-functional-requirements)
10. [Milestones & Phased Rollout](#10-milestones--phased-rollout)
11. [Open Questions & Decisions Needed](#11-open-questions--decisions-needed)

---

## 1. Executive Summary

EventConnect is a **request-to-book event services marketplace** — think "Rapido for Events." Customers don't browse and instantly book. Instead, they **build an Event Cart** of services (Venue, Catering, Decor, Photography, etc.), fire off a request, and vendors have a **strict 12-hour window** to accept or reject. The platform orchestrates split payments via Stripe Connect, enforces cancellation penalties via a financial ledger, and masks private information until payment is confirmed.

The core differentiator is the **time-pressured booking loop** — creating urgency for vendors while giving customers a unified, card-stack dashboard to manage every service under a single Event ID.

---

## 2. User Personas

| Persona | Description | Primary Goal |
|---|---|---|
| **Customer (Event Organizer)** | Individual or small business planning an event (wedding, corporate meetup, birthday). | Find, request, and book multiple services in one flow with transparent pricing. |
| **Vendor (Service Provider)** | Venue owner, caterer, decorator, photographer, DJ, etc. | Receive qualified leads, manage availability, get paid reliably. |
| **Platform Admin** | EventConnect operations team. | Monitor bookings, resolve disputes, manage platform fees and penalties. |

---

## 3. Core User Flows & "Rapido" Logic

### 3.1 The Booking Loop

```
Customer Browses → Adds to Event Cart → Submits Request
        ↓
   [Request Created — status: PENDING]
        ↓
   Vendor receives notification → 12-Hour Countdown starts
        ↓
   ┌─────────────────────────────────────────────┐
   │  Vendor ACCEPTS        Vendor REJECTS        │
   │       ↓                     ↓                │
   │  status: ACCEPTED      status: REJECTED      │
   │       ↓                     ↓                │
   │  Customer pays         Customer notified,     │
   │       ↓                can re-request         │
   │  status: PAID                                 │
   └─────────────────────────────────────────────┘
        ↓ (if no action in 12 hours)
   status: EXPIRED_12H → Customer notified, can re-request
```

**Key Rules:**

- A single Event can contain multiple Bookings (one per vendor/service).
- Each Booking has its own independent 12-hour timer.
- Customers cannot pay until the vendor explicitly accepts.
- Vendors who let requests expire repeatedly receive a "Reliability Score" hit.

### 3.2 Availability UI Specification

Every vendor card displayed in search/browse results must communicate availability at a glance:

| State | Visual Treatment | Interaction |
|---|---|---|
| **Available** | Full-color card. Green "health bar" at 70–100%. | Clickable → Add to Cart. |
| **Limited Availability** | Full-color card. Yellow/amber health bar at 30–69%. | Clickable with tooltip: "Limited dates remaining this month." |
| **Busy** | Slightly desaturated card. Red health bar at 1–29%. | Clickable but shows warning sheet before adding. |
| **Blocked Date** | Grayscale card. `pointer-events-none`. Health bar empty. | Unclickable. Overlay text: "Unavailable for your date." |
| **Pending Request (yours)** | Card border pulses with a subtle `animate-pulse` ring. Badge: "Request Sent." | Clicking opens the booking status detail. |

**Health Bar Calculation:**

```
availability_score = (available_slots_this_month / total_slots_this_month) × 100
```

Vendors define their `total_slots_this_month` (e.g., a venue might handle 8 events/month).

### 3.3 Event Cart UX

The Event Cart behaves like a **multi-vendor checkout** — similar to a food delivery app with items from different restaurants, but here each "item" is a service booking request.

- Cart is accessible via a persistent floating action button (bottom-right on mobile, sidebar sheet on desktop).
- Each item in cart shows: Vendor name, Service type, Requested date, Quoted price range.
- **Submit Request** sends all cart items simultaneously. Each becomes an independent Booking with its own 12-hour timer.
- Cart state is persisted client-side via Zustand with `localStorage` middleware.

---

## 4. Financial Logic — "The Agreement"

### 4.1 Vendor SLA (Digital Agreement)

Upon registration, every vendor must digitally sign an SLA before their profile goes live. The SLA covers:

| Clause | Detail |
|---|---|
| **Platform Fee** | X% (configurable, default 12%) auto-deducted from every payout via Stripe Connect split. |
| **Cancellation Penalty** | If vendor cancels **after accepting** a booking, a penalty of Y% of the booking value is logged as a "Debt" on their account. This debt is auto-deducted from their next payout(s). |
| **No-Show Penalty** | If a vendor no-shows on the event date (customer-reported + admin-verified), penalty is 100% refund to customer + Z% fine from vendor's future earnings. |
| **Response SLA** | Vendors who let >30% of requests expire in a rolling 30-day window get a "Slow Responder" badge and reduced search ranking. |

### 4.2 Penalty Ledger System

Penalties are **not** instant charges. They are ledger entries (debts) that offset future earnings:

```
Vendor earns ₹50,000 from Booking #102
Vendor has ₹8,000 outstanding debt from cancelled Booking #98

Payout = ₹50,000 - ₹6,000 (12% platform fee) - ₹8,000 (debt) = ₹36,000
Remaining debt = ₹0
```

If the debt exceeds the payout, the remainder carries forward. Vendors with outstanding debt >₹50,000 (configurable) are suspended from receiving new requests.

### 4.3 Customer Refund Logic

| Cancellation Window | Refund |
|---|---|
| >14 days before event | 100% refund |
| 7–14 days before event | 85% refund (15% retained as platform fee) |
| <7 days before event | 50% refund |
| <48 hours before event | No refund |

**Friction Modal (Mandatory):**

Before any customer cancellation, a multi-step confirmation modal appears:

1. **Step 1:** "Are you sure you want to cancel [Service Name] for [Event Name]?" with a summary of what they lose.
2. **Step 2:** "You will receive ₹X back out of ₹Y paid. ₹Z is non-refundable." with explicit amounts.
3. **Step 3:** Final confirmation button with a 5-second cooldown (`disabled` state with countdown).

---

## 5. Privacy & Safety

### 5.1 Phone Number Masking

- Vendor phone numbers are **never** exposed to customers until booking status = `PAID`.
- Customer phone numbers are **never** exposed to vendors until booking status = `PAID`.
- Pre-payment communication happens via an **in-app messaging system** scoped to each Booking ID.
- After payment, numbers are revealed with a one-tap call button.
- Admin can toggle a "proxy number" system (Twilio/Exotel integration) as a future enhancement, but MVP uses simple show/hide logic.

### 5.2 Identity Verification

- Vendors must upload a government ID and business registration during onboarding (stored in Supabase Storage, access-controlled).
- Customers verify via email + phone OTP at signup.

### 5.3 Review System

- Reviews are **only** possible after the event date has passed and status = `PAID` or `COMPLETED`.
- Double-blind: Both parties review independently, reviews are revealed simultaneously after both submit (or after 7 days, whichever comes first).

---

## 6. My Bookings Dashboard — Card Stack Interface

The customer's **My Bookings** page is organized as a stack of Event Cards, each expandable into individual Service Tickets.

```
┌─────────────────────────────────────────┐
│  🎉 Arjun & Priya's Wedding            │
│  Event ID: EVT-2026-0042                │
│  Date: March 15, 2026                   │
│  Total: ₹4,50,000 | 4 Services          │
│                                         │
│  ┌───────────┐ ┌───────────┐            │
│  │ 🏛 Venue  │ │ 🍽 Catering│            │
│  │ PAID ✅   │ │ ACCEPTED  │            │
│  │ ₹2,00,000 │ │ ₹1,20,000 │            │
│  └───────────┘ └───────────┘            │
│  ┌───────────┐ ┌───────────┐            │
│  │ 🎨 Decor  │ │ 📸 Photo  │            │
│  │ PENDING ⏳│ │ PENDING ⏳│            │
│  │ ₹80,000   │ │ ₹50,000   │            │
│  └───────────┘ └───────────┘            │
└─────────────────────────────────────────┘
```

Each service ticket is an interactive card that expands on click to show:

- Vendor details (masked until paid)
- Status timeline (Requested → Accepted → Paid → Completed)
- 12-hour countdown timer (if status = `PENDING`)
- Chat thread with vendor
- Cancel button (with friction modal)

---

## 7. Technical Architecture

### 7.1 Prescribed Technology Stack

| Layer | Technology | Version / Notes |
|---|---|---|
| **Framework** | Next.js | 16.1+ (App Router, Turbopack) |
| **UI Library** | React | 19.2+ (React Compiler, Server Actions) |
| **Language** | TypeScript | 5.9+ (Strict Mode) |
| **Component System** | shadcn/ui | Latest — customized theme tokens |
| **Styling** | Tailwind CSS | v4.1+ (Ox engine, zero-runtime) |
| **Animation** | Motion (Framer Motion) | Micro-interactions, page transitions |
| **Icons** | Lucide React | Full icon set |
| **Backend / DB** | Supabase | PostgreSQL, Auth, Storage, Realtime |
| **Real-Time** | Supabase Realtime | Countdown timers, status broadcasts |
| **Edge Logic** | Supabase Edge Functions (Deno) | 12h expiry crons, penalty calc |
| **Client State** | Zustand | Event Cart, UI state, localStorage persist |
| **Server State** | TanStack Query v5 | Availability caching, optimistic updates |
| **Forms** | React Hook Form + Zod | All forms validated with Zod schemas |
| **Payments** | Stripe Connect (Marketplace) | Split payments: Platform + Vendor |

### 7.2 Database Schema (Mermaid)

```mermaid
erDiagram
    USERS {
        uuid id PK
        text email
        text phone
        text full_name
        text avatar_url
        enum role "CUSTOMER | VENDOR | ADMIN"
        timestamp created_at
        timestamp updated_at
    }

    VENDOR_PROFILES {
        uuid id PK
        uuid user_id FK
        text business_name
        text business_type "VENUE | CATERING | DECOR | PHOTOGRAPHY | DJ | OTHER"
        text description
        text[] service_areas
        jsonb pricing "min, max, unit"
        int total_monthly_slots
        int used_monthly_slots
        float reliability_score "0.0 - 5.0"
        boolean is_verified
        boolean is_suspended
        text stripe_connect_account_id
        jsonb sla_agreement "signed, signed_at, version"
        timestamp created_at
    }

    VENDOR_BLOCKED_DATES {
        uuid id PK
        uuid vendor_id FK
        date blocked_date
        text reason
    }

    EVENTS {
        uuid id PK
        uuid customer_id FK
        text event_name
        text event_type "WEDDING | CORPORATE | BIRTHDAY | OTHER"
        date event_date
        text event_city
        text event_address
        int estimated_guests
        jsonb additional_notes
        enum status "DRAFT | ACTIVE | COMPLETED | CANCELLED"
        decimal total_estimated_cost
        timestamp created_at
        timestamp updated_at
    }

    BOOKINGS {
        uuid id PK
        uuid event_id FK
        uuid customer_id FK
        uuid vendor_id FK
        text service_type "VENUE | CATERING | DECOR | PHOTOGRAPHY | DJ | OTHER"
        enum status "PENDING | ACCEPTED | REJECTED | EXPIRED_12H | PAID | VENDOR_CANCELLED | CUSTOMER_CANCELLED | COMPLETED | DISPUTED"
        decimal quoted_price
        decimal final_price
        decimal platform_fee_amount
        decimal vendor_payout_amount
        timestamp request_sent_at
        timestamp expires_at "request_sent_at + 12 hours"
        timestamp responded_at
        timestamp paid_at
        timestamp cancelled_at
        text cancellation_reason
        text stripe_payment_intent_id
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }

    PENALTIES {
        uuid id PK
        uuid vendor_id FK
        uuid booking_id FK
        enum penalty_type "CANCELLATION | NO_SHOW | SLA_BREACH"
        decimal amount
        decimal amount_recovered
        enum status "OUTSTANDING | PARTIALLY_RECOVERED | RECOVERED | WAIVED"
        text reason
        timestamp created_at
        timestamp recovered_at
    }

    PAYOUTS {
        uuid id PK
        uuid vendor_id FK
        uuid booking_id FK
        decimal gross_amount
        decimal platform_fee
        decimal penalty_deduction
        decimal net_payout
        text stripe_transfer_id
        enum status "PENDING | PROCESSING | COMPLETED | FAILED"
        timestamp created_at
    }

    MESSAGES {
        uuid id PK
        uuid booking_id FK
        uuid sender_id FK
        text content
        boolean is_read
        timestamp created_at
    }

    REVIEWS {
        uuid id PK
        uuid booking_id FK
        uuid reviewer_id FK
        uuid reviewee_id FK
        int rating "1-5"
        text comment
        boolean is_revealed
        timestamp created_at
    }

    REFUNDS {
        uuid id PK
        uuid booking_id FK
        uuid customer_id FK
        decimal original_amount
        decimal refund_amount
        decimal retained_amount
        text refund_reason
        text stripe_refund_id
        enum status "PENDING | PROCESSED | FAILED"
        timestamp created_at
    }

    USERS ||--o{ EVENTS : "creates"
    USERS ||--o| VENDOR_PROFILES : "has"
    VENDOR_PROFILES ||--o{ VENDOR_BLOCKED_DATES : "blocks"
    EVENTS ||--o{ BOOKINGS : "contains"
    USERS ||--o{ BOOKINGS : "customer"
    VENDOR_PROFILES ||--o{ BOOKINGS : "vendor"
    BOOKINGS ||--o{ MESSAGES : "has"
    BOOKINGS ||--o| REVIEWS : "reviewed"
    BOOKINGS ||--o| PENALTIES : "incurs"
    BOOKINGS ||--o| PAYOUTS : "triggers"
    BOOKINGS ||--o| REFUNDS : "triggers"
    VENDOR_PROFILES ||--o{ PENALTIES : "owes"
    VENDOR_PROFILES ||--o{ PAYOUTS : "receives"
```

### 7.3 Key Database Enums & RLS Policies

```sql
-- Status Enum for Bookings
CREATE TYPE booking_status AS ENUM (
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED_12H',
  'PAID',
  'VENDOR_CANCELLED',
  'CUSTOMER_CANCELLED',
  'COMPLETED',
  'DISPUTED'
);

-- Status Enum for Penalties
CREATE TYPE penalty_status AS ENUM (
  'OUTSTANDING',
  'PARTIALLY_RECOVERED',
  'RECOVERED',
  'WAIVED'
);

-- RLS Policies
-- Customers can only see their own bookings
CREATE POLICY "customers_own_bookings" ON bookings
  FOR SELECT USING (auth.uid() = customer_id);

-- Vendors can only see bookings assigned to them
CREATE POLICY "vendors_own_bookings" ON bookings
  FOR SELECT USING (
    vendor_id IN (
      SELECT id FROM vendor_profiles WHERE user_id = auth.uid()
    )
  );

-- Phone numbers hidden until PAID
-- (Enforced at application layer via Server Actions, not raw DB access)
```

### 7.4 Supabase Realtime — 12-Hour Countdown

The countdown timer is powered by Supabase Realtime subscriptions:

```typescript
// Client-side: Subscribe to booking status changes
const channel = supabase
  .channel(`booking:${bookingId}`)
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'bookings',
      filter: `id=eq.${bookingId}`,
    },
    (payload) => {
      // Update UI immediately when vendor accepts/rejects
      // or when edge function expires the booking
      updateBookingStatus(payload.new.status);
    }
  )
  .subscribe();
```

**Client-side timer:** The countdown is rendered client-side using `expires_at - Date.now()`. The actual expiry is enforced server-side by a Supabase Edge Function cron.

### 7.5 Supabase Edge Functions

#### `expire-pending-bookings` (Cron — runs every 5 minutes)

```typescript
// supabase/functions/expire-pending-bookings/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Find all PENDING bookings where expires_at < now
  const { data: expired, error } = await supabase
    .from("bookings")
    .update({
      status: "EXPIRED_12H",
      updated_at: new Date().toISOString(),
    })
    .eq("status", "PENDING")
    .lt("expires_at", new Date().toISOString())
    .select();

  // Update vendor reliability scores
  if (expired?.length) {
    for (const booking of expired) {
      await supabase.rpc("decrement_reliability_score", {
        p_vendor_id: booking.vendor_id,
        p_decrement: 0.1,
      });
    }
  }

  return new Response(
    JSON.stringify({ expired: expired?.length ?? 0 }),
    { headers: { "Content-Type": "application/json" } }
  );
});
```

#### `calculate-penalty` (Invoked on vendor cancellation)

```typescript
// supabase/functions/calculate-penalty/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  const { booking_id } = await req.json();
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data: booking } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", booking_id)
    .single();

  if (booking?.status !== "ACCEPTED") {
    return new Response(
      JSON.stringify({ error: "Invalid state" }),
      { status: 400 }
    );
  }

  const penaltyRate = 0.15; // 15% of booking value
  const penaltyAmount = booking.final_price * penaltyRate;

  // Log penalty
  await supabase.from("penalties").insert({
    vendor_id: booking.vendor_id,
    booking_id: booking.id,
    penalty_type: "CANCELLATION",
    amount: penaltyAmount,
    amount_recovered: 0,
    status: "OUTSTANDING",
    reason: `Vendor cancelled after accepting booking ${booking.id}`,
  });

  // Update booking status
  await supabase
    .from("bookings")
    .update({
      status: "VENDOR_CANCELLED",
      cancelled_at: new Date().toISOString(),
    })
    .eq("id", booking_id);

  // Trigger customer refund (100% for vendor cancellation)
  await supabase.from("refunds").insert({
    booking_id: booking.id,
    customer_id: booking.customer_id,
    original_amount: booking.final_price,
    refund_amount: booking.final_price,
    retained_amount: 0,
    refund_reason: "Vendor cancelled after accepting",
    status: "PENDING",
  });

  return new Response(JSON.stringify({ penalty: penaltyAmount }));
});
```

### 7.6 Next.js Server Actions — API Route Structure

All mutations go through **Server Actions** (not traditional API routes). Read operations use TanStack Query hitting Supabase directly from the client (with RLS enforcement).

```
app/
├── (auth)/
│   ├── login/page.tsx
│   ├── signup/page.tsx
│   └── actions.ts                    # signUp, signIn, signOut
│
├── (customer)/
│   ├── explore/
│   │   ├── page.tsx                  # Browse vendors
│   │   └── [vendorId]/page.tsx       # Vendor detail
│   ├── cart/
│   │   └── actions.ts                # submitEventRequest()
│   ├── my-events/
│   │   ├── page.tsx                  # Event card stack
│   │   └── [eventId]/page.tsx        # Event detail + service tickets
│   └── actions/
│       ├── create-event.ts           # createEvent()
│       ├── submit-request.ts         # submitBookingRequest()
│       ├── cancel-booking.ts         # cancelBookingAsCustomer()
│       └── process-payment.ts        # processPayment()
│
├── (vendor)/
│   ├── dashboard/page.tsx            # Incoming requests, earnings
│   ├── bookings/
│   │   └── [bookingId]/page.tsx      # Booking detail + accept/reject
│   ├── availability/page.tsx         # Calendar + blocked dates
│   ├── earnings/page.tsx             # Payout history + penalties
│   └── actions/
│       ├── respond-to-request.ts     # acceptBooking(), rejectBooking()
│       ├── cancel-accepted.ts        # cancelAcceptedBooking() → triggers penalty
│       ├── update-availability.ts    # blockDates(), updateSlots()
│       └── update-profile.ts         # updateVendorProfile()
│
├── (admin)/
│   ├── dashboard/page.tsx
│   ├── disputes/page.tsx
│   └── actions/
│       ├── resolve-dispute.ts
│       ├── waive-penalty.ts
│       └── suspend-vendor.ts
│
├── (shared)/
│   └── messages/
│       └── [bookingId]/page.tsx      # In-app chat
│
└── layout.tsx
```

#### Key Server Action — `submitBookingRequest`

```typescript
// app/(customer)/actions/submit-request.ts
"use server";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const RequestSchema = z.object({
  eventId: z.string().uuid(),
  items: z
    .array(
      z.object({
        vendorId: z.string().uuid(),
        serviceType: z.enum([
          "VENUE",
          "CATERING",
          "DECOR",
          "PHOTOGRAPHY",
          "DJ",
          "OTHER",
        ]),
        quotedPrice: z.number().positive(),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export async function submitBookingRequest(
  input: z.infer<typeof RequestSchema>
) {
  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Invalid request data",
      details: parsed.error.flatten(),
    };
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: () => cookieStore }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000); // +12h

  // Validate vendor availability for each item
  for (const item of parsed.data.items) {
    const { data: vendor } = await supabase
      .from("vendor_profiles")
      .select("is_suspended, used_monthly_slots, total_monthly_slots")
      .eq("id", item.vendorId)
      .single();

    if (vendor?.is_suspended) {
      return { error: `Vendor ${item.vendorId} is currently suspended.` };
    }
    if (vendor && vendor.used_monthly_slots >= vendor.total_monthly_slots) {
      return { error: `Vendor ${item.vendorId} has no available slots.` };
    }

    // Check blocked dates
    const { data: event } = await supabase
      .from("events")
      .select("event_date")
      .eq("id", parsed.data.eventId)
      .single();

    const { data: blocked } = await supabase
      .from("vendor_blocked_dates")
      .select("id")
      .eq("vendor_id", item.vendorId)
      .eq("blocked_date", event?.event_date)
      .maybeSingle();

    if (blocked) {
      return {
        error: `Vendor ${item.vendorId} is blocked on your event date.`,
      };
    }
  }

  // Create all bookings in a batch
  const bookings = parsed.data.items.map((item) => ({
    event_id: parsed.data.eventId,
    customer_id: user.id,
    vendor_id: item.vendorId,
    service_type: item.serviceType,
    status: "PENDING",
    quoted_price: item.quotedPrice,
    request_sent_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
    metadata: { customer_notes: item.notes },
  }));

  const { data, error } = await supabase
    .from("bookings")
    .insert(bookings)
    .select();

  if (error) return { error: "Failed to create booking requests." };

  // TODO: Trigger push notifications to vendors

  revalidatePath("/my-events");
  return { success: true, bookings: data };
}
```

### 7.7 Stripe Connect — Split Payment Flow

```
Customer pays ₹1,00,000 for a Venue booking
        ↓
Stripe Payment Intent created with transfer_data:
  → Platform fee (12%): ₹12,000 → EventConnect's Stripe account
  → Vendor payout: ₹88,000 → Vendor's Connected Account
        ↓
If vendor has ₹8,000 outstanding penalty:
  → Actual transfer to vendor: ₹80,000
  → ₹8,000 logged as recovered in Penalties ledger
```

**Implementation via Server Action:**

```typescript
// Simplified — actual implementation uses Stripe SDK
const paymentIntent = await stripe.paymentIntents.create({
  amount: bookingAmount * 100, // in paise
  currency: "inr",
  payment_method: paymentMethodId,
  application_fee_amount: platformFee * 100,
  transfer_data: {
    destination: vendorStripeAccountId,
  },
  metadata: {
    booking_id: bookingId,
    event_id: eventId,
  },
});
```

---

## 8. Component Map — shadcn/ui + Custom Components

| Feature | shadcn/ui Components | Custom / Motion Enhancement |
|---|---|---|
| **Vendor Browse Cards** | `Card`, `Badge`, `Progress` | Health bar uses `Progress` with dynamic color. Motion: `whileHover` scale. Grayscale filter for blocked. |
| **Event Cart (Sidebar)** | `Sheet`, `ScrollArea`, `Separator` | Motion: `AnimatePresence` for item add/remove. Zustand-powered. |
| **12-Hour Countdown** | `Badge` (inside `Card`) | Custom `CountdownTimer` component. `Toast` notification at 1-hour and 15-min marks. |
| **Booking Status Timeline** | `Card`, custom stepper | Motion: step transitions with `layout` animation. |
| **Cancellation Friction Modal** | `AlertDialog` (3-step) | Step 2 shows financial impact. Step 3 has 5s cooldown on confirm button. |
| **Vendor Accept/Reject** | `Card`, `Button` (destructive variant), `AlertDialog` | Accept = primary green. Reject = destructive red with confirmation. |
| **My Bookings Card Stack** | `Card`, `Collapsible`, `Accordion` | Motion: stagger animation on load. Expand/collapse with `layout` prop. |
| **Service Tickets** | `Card` (nested), `Badge`, `Avatar` | Status-colored left border. Pulse animation for PENDING. |
| **Search & Filter** | `Input`, `Select`, `Popover`, `Calendar`, `Slider` | Date picker for event date. Price range slider. City selector. |
| **In-App Messaging** | `ScrollArea`, `Input`, `Avatar` | Real-time via Supabase Realtime channel per booking. |
| **Vendor Onboarding Form** | `Form` (react-hook-form), `Input`, `Select`, `Textarea`, `Checkbox` | Multi-step form with Zod validation. SLA agreement checkbox. |
| **Earnings Dashboard** | `Card`, `Table`, `Badge` | Penalty items highlighted in red. Payout items in green. |
| **Toast Notifications** | `Toast` / `Sonner` | Timer alerts, status changes, payment confirmations. |
| **Navigation** | `NavigationMenu`, `DropdownMenu`, `Avatar` | Role-based nav items (Customer vs Vendor vs Admin). |
| **Data Tables (Admin)** | `Table`, `DropdownMenu`, `Badge`, `Pagination` | Filterable, sortable booking/dispute management. |

---

## 9. Non-Functional Requirements

| Requirement | Target |
|---|---|
| **Page Load (LCP)** | < 2.5s on 4G mobile |
| **Time to Interactive** | < 3.5s |
| **Realtime Latency** | Status updates delivered < 500ms via Supabase Realtime |
| **Availability** | 99.9% uptime (Supabase + Vercel) |
| **Data Residency** | Supabase project in `ap-south-1` (Mumbai) for Indian users |
| **Mobile Responsiveness** | Full mobile-first responsive design |
| **Accessibility** | WCAG 2.1 AA (shadcn/ui provides accessible primitives) |
| **SEO** | Server-rendered vendor pages for organic discovery |

---

## 10. Milestones & Phased Rollout

| Phase | Scope | Timeline |
|---|---|---|
| **Phase 1 — MVP** | Customer browse, Event Cart, Request flow, Vendor accept/reject, 12h timer, Basic payment (no split), My Bookings dashboard. | 8 weeks |
| **Phase 2 — Payments & Penalties** | Stripe Connect integration, split payments, penalty ledger, refund logic, vendor earnings dashboard. | 4 weeks |
| **Phase 3 — Trust & Safety** | Phone masking, in-app messaging, review system, vendor verification, SLA enforcement. | 4 weeks |
| **Phase 4 — Growth** | Vendor analytics, customer event templates, push notifications, SEO optimization, admin dispute resolution panel. | 4 weeks |

---

## 11. Open Questions & Decisions Needed

| # | Question | Owner | Status |
|---|---|---|---|
| 1 | Exact platform fee percentage (proposed: 12%) | Business | ⏳ Pending |
| 2 | Cancellation penalty rates for vendors (proposed: 15%) | Legal / Business | ⏳ Pending |
| 3 | Customer refund tiers — are the proposed windows correct? | Business | ⏳ Pending |
| 4 | Should we support negotiation (counter-offers) in MVP or Phase 2? | Product | ⏳ Pending |
| 5 | Proxy phone numbers (Exotel) vs simple show/hide for MVP? | Engineering | 💡 Recommend show/hide |
| 6 | Multi-city launch or single city first? | Business | ⏳ Pending |
| 7 | Vendor subscription tier (free vs premium listing) in scope? | Business | 🔜 Deferred to Phase 4+ |

---

> **This PRD serves as the single source of truth for the EventConnect platform.** All engineering, design, and QA work should reference this document. Sections will be updated as open questions are resolved and scope is refined through stakeholder review.

