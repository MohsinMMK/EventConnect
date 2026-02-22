# EventConnect - AI Assistant Guide

> **Quick Reference for AI Development Agents**

---

## 🎯 Current Status (February 22, 2026)

**Phases 1-4: COMPLETE** ✅
- Real Data Layer (Supabase)
- Booking Engine (State machine, 12h expiry)
- Authentication (RBAC, Onboarding, KYC)
- Payments (Razorpay + Stripe, Ledger)

**Next: Phase 5** - Realtime Messaging, Privacy, and Trust Layer

---

## 📁 Documentation Structure (Simplified)

### Active Development Files
| File | Purpose |
|------|---------|
| `docs/NEXT_PHASE.md` | **PRIMARY** - Detailed spec for current phase |
| `docs/IMPLEMENTATION_GUIDE.md` | Phase sequence, standards, quick reference |
| `docs/EventConnect-PRD.md` | Product requirements (reference) |

### Archive (Historical)
| Location | Contents |
|----------|----------|
| `docs/ARCHIVE/` | Completed phase summaries (PHASE1-4) |
| `docs/ARCHIVE/` | Old planning docs (timeline, dependencies) |

### Operational
| File | Purpose |
|------|---------|
| `docs/RUNBOOKS.md` | Incident response |
| `docs/ROLLBACK.md` | Deployment rollback |
| `docs/STAGED_ROLLOUT.md` | Launch phases |
| `docs/SECURITY_CHECKLIST.md` | Security requirements |

---

## 🚀 Development Workflow

### When User Says: "Implement Phase X"

1. **Read `docs/NEXT_PHASE.md`** - Contains detailed implementation spec
2. **Read `docs/IMPLEMENTATION_GUIDE.md`** - For patterns and standards
3. **Implement** following the file structure in NEXT_PHASE.md
4. **Run quality checks:**
   ```bash
   bun run lint
   bun run typecheck
   bun run build
   ```

### When User Says: "What's next?" or "Status?"

Check `docs/IMPLEMENTATION_GUIDE.md` - Quick Status table at top.

### When User Needs Patterns/Standards

Reference `docs/SHARED_PATTERNS.md` or `docs/API_CONTRACTS.md`.

---

## 🛠️ Technical Standards

### Service Layer Pattern
```typescript
"use server";

export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

// Types in separate file for "use server" compatibility
import type { SomeType } from "./service-types";
```

### Type Casting (Supabase Relations)
```typescript
// Cast relation arrays
const event = ((booking.event as unknown) as Event[])?.[0];
```

### Link Href (Next.js 16)
```typescript
<Link href={"/path" as any}>Link</Link>
```

### Auth Guards
```typescript
import { requireCustomer, requireVendor } from "@/lib/supabase/server";

const user = await requireCustomer(); // Throws if not customer
```

---

## ✅ Quality Gates

Every implementation must pass:

```bash
bun run lint        # ESLint
bun run typecheck   # TypeScript strict mode
bun run build       # Next.js production build
```

---

## 🔄 Phase Sequence

| Phase | Name | Status |
|-------|------|--------|
| 1 | Data Layer | ✅ Complete |
| 2 | Booking Engine | ✅ Complete |
| 3 | Authentication | ✅ Complete |
| 4 | Payments | ✅ Complete |
| **5** | **Realtime/Privacy** | 🔄 **Next** |
| 6 | Admin Operations | ⏳ Planned |
| 7 | Quality Engineering | ⏳ Planned |
| 8 | Performance | ⏳ Planned |
| 9 | Observability | ⏳ Planned |
| 10 | Growth Loop | ⏳ Planned |

---

## 📞 Key Integration Points

### Phase 5 (Current) Dependencies
- Uses `bookings` table (Phase 2)
- Uses `messages` table (Phase 1 schema)
- Uses `reviews` table (Phase 1 schema)
- Uses auth guards (Phase 3)
- Uses PAID status trigger (Phase 4)

### Critical Files
| File | Purpose |
|------|---------|
| `src/lib/supabase/server.ts` | Auth guards |
| `src/services/bookings.ts` | Booking state |
| `src/services/payments.ts` | Payment status |
| `src/types/domain.ts` | Shared types |

---

## 📝 Notes

- **Never** read all docs at once - use targeted reads
- **Always** run build after implementation
- **Phase 5** is scoped to: Messaging + Privacy + Reviews only
- **Phase 6** will be: Admin + Disputes

---

*Updated: February 22, 2026*
