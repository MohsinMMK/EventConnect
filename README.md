# EventConnect

A **request-to-book event services marketplace** connecting customers with event vendors for weddings, corporate events, birthdays, and other celebrations.

[![Next.js](https://img.shields.io/badge/Next.js-16.1.x-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.x-blue)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.x-blue)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.1.x-cyan)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-green)](https://supabase.com/)
[![Stripe](https://img.shields.io/badge/Stripe-Connect-purple)](https://stripe.com/connect)

---

## Table of Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Getting Started](#getting-started)
4. [Development](#development)
5. [Build & Deployment](#build--deployment)
6. [Project Structure](#project-structure)
7. [Environment Variables](#environment-variables)
8. [Troubleshooting](#troubleshooting)
9. [Documentation](#documentation)
10. [License](#license)

---

## Features

### For Customers

- **Event Planning**: Create events with detailed requirements (date, location, guest count, budget)
- **Vendor Discovery**: Browse and filter vendors by service type, location, and pricing
- **Request-to-Book**: Send booking requests to multiple vendors
- **Secure Messaging**: Chat with vendors before and after booking
- **Multi-Vendor Cart**: Add multiple vendors to a single event
- **Review System**: Double-blind reviews revealed after event completion

### For Vendors

- **Business Profile**: Showcase services, pricing, and portfolio
- **Request Management**: Accept/decline booking requests within 12-hour window
- **Availability Calendar**: Manage booking slots and blocked dates
- **Earnings Dashboard**: Track payouts and transaction history
- **Analytics**: View performance metrics and reliability scores
- **Stripe Connect**: Secure payment processing with automatic payouts

### For Admins

- **Dispute Resolution**: Workbench for handling customer-vendor disputes
- **Vendor Management**: Suspend/verify vendors, view penalties
- **Booking Oversight**: Monitor all transactions and status transitions
- **Platform Metrics**: View conversion rates and platform health

---

## Architecture

### Tech Stack

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 16.1.x (App Router, Turbopack) |
| **UI Library** | React 19.2.x |
| **Language** | TypeScript 5.9.x (strict mode) |
| **Styling** | Tailwind CSS 4.1.x |
| **UI Components** | shadcn/ui primitives |
| **State (Client)** | Zustand |
| **State (Server)** | TanStack Query v5 |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth with RLS |
| **Real-time** | Supabase Realtime |
| **Payments** | Stripe Connect |
| **Error Tracking** | Sentry |
| **Analytics** | PostHog |
| **Package Manager** | Bun |

### System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Next.js 16 App                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Customer  │  │   Vendor    │  │         Admin           │  │
│  │   Routes    │  │   Routes    │  │        Routes           │  │
│  └──────┬──────┘  └──────┬──────┘  └───────────┬─────────────┘  │
│         │                │                     │                │
│         └────────────────┴─────────────────────┘                │
│                          │                                      │
│              ┌───────────┴───────────┐                          │
│              │   Server Actions      │                          │
│              │   (Business Logic)    │                          │
│              └───────────┬───────────┘                          │
│                          │                                      │
└──────────────────────────┼──────────────────────────────────────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
    ┌──────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐
    │  Supabase   │ │   Stripe    │ │   Sentry    │
    │  (DB/Auth)  │ │  (Payments) │ │   (Errors)  │
    └─────────────┘ └─────────────┘ └─────────────┘
```

### Booking State Machine

```
┌─────────┐    accept     ┌──────────┐    pay      ┌────────┐
│ PENDING │ ────────────► │ ACCEPTED │ ──────────► │  PAID  │
└────┬────┘               └────┬─────┘             └───┬────┘
     │                         │                       │
     │ decline                 │ cancel               │ cancel
     │                         │                       │
     ▼                         ▼                       ▼
┌─────────┐               ┌──────────┐           ┌──────────┐
│DECLINED │               │CANCELLED │           │DISPUTED  │
└─────────┘               └──────────┘           └────┬─────┘
                                                      │
                                     resolve          │
                                                      ▼
                                                 ┌────────┐
                                                 │RESOLVED│
                                                 └────────┘
```

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (v1.0+)
- [Node.js](https://nodejs.org/) (v20+, for compatibility)
- Supabase account
- Stripe account (for payments)

### Installation

1. **Clone the repository**

```bash
git clone <repository-url>
cd EventConnect
```

2. **Install dependencies**

```bash
bun install
```

3. **Set up environment variables**

```bash
copy .env.example .env
# Edit .env with your credentials
```

4. **Set up Supabase**

```bash
# Run migrations
supabase db reset

# Or apply migrations manually via Supabase Dashboard
# File: supabase/migrations/20260217_init_eventconnect.sql
```

5. **Start development server**

```bash
bun run dev
```

Visit `http://localhost:3000` to see the application.

---

## Development

### Available Scripts

```bash
# Development (Turbopack)
bun run dev

# Build for production
bun run build

# Start production server
bun run start

# Lint code
bun run lint

# Type check
bun run typecheck

# Run tests
bun run test
bun run test:watch
bun run test:e2e

# Sync AGENT.md ↔ CLAUDE.md
bun run docs:sync
bun run docs:sync:watch
```

### Code Style

- **TypeScript**: Strict mode enabled
- **ESLint**: Next.js recommended config
- **Imports**: Use `@/` path aliases
- **Components**: Prefer Server Components, add `"use client"` only when needed

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/your-feature

# Make changes, commit
git add .
git commit -m "feat: your feature description"

# Push and create PR
git push origin feature/your-feature
```

---

## Build & Deployment

### Production Build

```bash
# Set production environment variables
export NODE_ENV=production

# Build
bun run build

# Output is in .next/ directory
```

### Deployment Options

#### Vercel (Recommended)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

#### Docker

```dockerfile
# Dockerfile example
FROM oven/bun:1

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

EXPOSE 3000
CMD ["bun", "run", "start"]
```

#### Self-Hosted

```bash
# Build locally
bun run build

# Copy to server
rsync -avz .next/ user@server:/var/www/eventconnect/

# Start with PM2 or systemd
```

---

## Project Structure

```
D:\EventConnect
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # Auth routes (login, signup)
│   │   │   ├── login/
│   │   │   ├── signup/
│   │   │   ├── forgot-password/
│   │   │   └── actions.ts      # Auth server actions
│   │   ├── (customer)/         # Customer routes
│   │   │   ├── explore/        # Vendor discovery
│   │   │   ├── my-events/      # Event management
│   │   │   └── cart/           # Event cart
│   │   ├── admin/              # Admin routes
│   │   │   ├── dashboard/
│   │   │   └── disputes/
│   │   ├── api/                # API routes
│   │   │   ├── webhooks/
│   │   │   │   └── stripe/     # Stripe webhooks
│   │   │   ├── health/         # Health check
│   │   │   └── metrics/        # Prometheus metrics
│   │   ├── vendor/             # Vendor routes
│   │   │   ├── dashboard/
│   │   │   ├── bookings/
│   │   │   ├── availability/
│   │   │   └── earnings/
│   │   ├── globals.css
│   │   ├── layout.tsx          # Root layout
│   │   ├── not-found.tsx       # 404 page
│   │   └── page.tsx            # Home page
│   ├── components/
│   │   ├── ui/                 # shadcn/ui components
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   └── ...
│   │   ├── shared/             # Shared components
│   │   │   ├── app-header.tsx
│   │   │   ├── skip-link.tsx
│   │   │   └── web-vitals.tsx
│   │   ├── analytics/
│   │   │   ├── analytics-provider.tsx
│   │   │   └── error-boundary.tsx
│   │   └── features/           # Feature components
│   │       ├── vendor/
│   │       ├── customer/
│   │       └── admin/
│   ├── features/               # Feature modules
│   │   ├── vendor/
│   │   ├── customer/
│   │   └── admin/
│   ├── hooks/                  # Custom React hooks
│   │   ├── use-cart.ts
│   │   ├── use-bookings.ts
│   │   └── use-vendors.ts
│   ├── lib/
│   │   ├── supabase/           # Supabase clients
│   │   │   ├── client.ts       # Browser client
│   │   │   ├── server.ts       # Server client
│   │   │   ├── middleware.ts   # Middleware client
│   │   │   └── types.ts        # Generated types
│   │   ├── validation/         # Zod schemas
│   │   │   └── schemas.ts
│   │   ├── observability/      # Monitoring
│   │   │   ├── logger.ts
│   │   │   ├── analytics.ts
│   │   │   └── error-tracking.ts
│   │   ├── utils.ts            # Utilities
│   │   ├── constants.ts        # Domain constants
│   │   └── env.ts              # Environment handling
│   ├── services/               # Business logic
│   │   ├── admin.ts            # Admin actions
│   │   ├── admin-types.ts      # Admin types
│   │   ├── stripe.ts           # Stripe integration
│   │   ├── reviews.ts          # Review system
│   │   └── ...
│   ├── stores/                 # Zustand stores
│   │   ├── event-cart.ts
│   │   └── auth-store.ts
│   ├── types/                  # TypeScript types
│   │   ├── domain.ts
│   │   └── api.ts
│   └── tests/                  # Tests
│       ├── setup.ts
│       └── utils.ts
├── docs/                       # Documentation
│   ├── IMPLEMENTATION_PHASES.md
│   ├── SHARED_PATTERNS.md
│   ├── API_CONTRACTS.md
│   └── ...
├── supabase/
│   ├── migrations/             # DB migrations
│   │   └── 20260217_init_eventconnect.sql
│   └── functions/              # Edge functions
│       ├── expire-pending-bookings/
│       └── calculate-penalty/
├── public/                     # Static assets
├── .env                        # Environment variables
├── .env.example                # Environment template
├── next.config.ts              # Next.js config
├── tsconfig.json               # TypeScript config
├── tailwind.config.ts          # Tailwind config
├── vitest.config.ts            # Vitest config
├── playwright.config.ts        # Playwright config
├── AGENT.md                    # AI assistant guide
└── CLAUDE.md                   # Mirror of AGENT.md
```

---

## Environment Variables

### Required

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Optional

```env
# Platform Configuration
PLATFORM_FEE_PERCENT=12
VENDOR_CANCELLATION_PENALTY_PERCENT=15
MAX_VENDOR_DEBT_INR=50000

# Observability
NEXT_PUBLIC_SENTRY_DSN=https://...
NEXT_PUBLIC_POSTHOG_KEY=phc_...
NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com

# Security
RATE_LIMIT_ENABLED=true
SECURITY_LOG_LEVEL=warn
METRICS_API_KEY=your-secret-key
SLACK_ALERT_WEBHOOK=https://hooks.slack.com/...

# Feature Flags
FEATURE_FLAG_NEW_CHECKOUT=false
FEATURE_FLAG_MAINTENANCE_MODE=false
```

---

## Troubleshooting

### Build Errors

#### TypeScript Strict Mode Errors

```
Type error: Type 'X' is not assignable to type 'Y'
```

**Solution**: Use `as unknown as` casting for Supabase relations and JSON fields:

```typescript
// Supabase relation casting (returns arrays)
const eventDate = ((booking.event as unknown) as { event_date: string }).event_date;

// Link href casting
<Link href={"/path" as any}>...</Link>
```

#### Server Action Type Export Error

```
"use server" files cannot export types
```

**Solution**: Move types to a separate `*-types.ts` file:

```typescript
// admin-types.ts - export types here
export interface AdminAction { ... }

// admin.ts - import and use
"use server";
import type { AdminAction } from "./admin-types";
```

#### Missing Environment Variables

```
Missing required environment variable: NEXT_PUBLIC_SUPABASE_URL
```

**Solution**: Create `.env` file with required variables:

```bash
copy .env.example .env
# Edit .env with your credentials
```

#### useSearchParams Error

```
useSearchParams() should be wrapped in a suspense boundary
```

**Solution**: Wrap component in Suspense:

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

### Runtime Errors

#### Stripe Initialization Error

```
Missing STRIPE_SECRET_KEY environment variable
```

**Solution**: The Stripe client uses lazy initialization. Ensure `STRIPE_SECRET_KEY` is set at runtime.

#### Supabase RLS Errors

```
new row violates row-level security policy
```

**Solution**: Check RLS policies in Supabase Dashboard or use service role key for admin operations.

### Development Issues

#### Port Already in Use

```bash
# Kill process on port 3000
npx kill-port 3000

# Or use different port
bun run dev -- --port 3001
```

#### Cache Issues

```bash
# Clear Next.js cache
rm -rf .next

# Clear Bun cache
bun pm cache rm

# Reinstall dependencies
rm -rf node_modules bun.lock
bun install
```

---

## Documentation

### Core Documentation

| Document | Description |
|----------|-------------|
| [`AGENT.md`](./AGENT.md) | AI assistant operating guide |
| [`CLAUDE.md`](./CLAUDE.md) | Mirror of AGENT.md |
| [`docs/IMPLEMENTATION_PHASES.md`](./docs/IMPLEMENTATION_PHASES.md) | Development roadmap |
| [`docs/SHARED_PATTERNS.md`](./docs/SHARED_PATTERNS.md) | Code patterns and conventions |
| [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) | API specifications |

### Phase Documentation

- [`docs/PHASE1_SUMMARY.md`](./docs/PHASE1_SUMMARY.md) - Data Layer
- [`docs/PHASE2_SUMMARY.md`](./docs/PHASE2_SUMMARY.md) - Booking Engine
- [`docs/PHASE3_SUMMARY.md`](./docs/PHASE3_SUMMARY.md) - Authentication
- [`docs/PHASE4_SUMMARY.md`](./docs/PHASE4_SUMMARY.md) - Payments
- [`docs/PHASE5_SUMMARY.md`](./docs/PHASE5_SUMMARY.md) - Messaging
- [`docs/PHASE6_SUMMARY.md`](./docs/PHASE6_SUMMARY.md) - Admin
- [`docs/PHASE7_SUMMARY.md`](./docs/PHASE7_SUMMARY.md) - Quality
- [`docs/PHASE8_SUMMARY.md`](./docs/PHASE8_SUMMARY.md) - Performance
- [`docs/PHASE9_SUMMARY.md`](./docs/PHASE9_SUMMARY.md) - Observability
- [`docs/PHASE10_SUMMARY.md`](./docs/PHASE10_SUMMARY.md) - Growth

### Operational Documentation

- [`docs/RUNBOOKS.md`](./docs/RUNBOOKS.md) - Operational procedures
- [`docs/ROLLBACK.md`](./docs/ROLLBACK.md) - Rollback strategies
- [`docs/STAGED_ROLLOUT.md`](./docs/STAGED_ROLLOUT.md) - Deployment strategy
- [`docs/LAUNCH_CHECKLIST.md`](./docs/LAUNCH_CHECKLIST.md) - Launch readiness

---

## License

[MIT License](./LICENSE)

---

## Contributing

Please read [`AGENT.md`](./AGENT.md) for coding standards and [`docs/CODE_REVIEW_CHECKLIST.md`](./docs/CODE_REVIEW_CHECKLIST.md) for contribution guidelines.

---

**Built with ❤️ for event planners and vendors**

For support, contact [support@eventconnect.app](mailto:support@eventconnect.app)
