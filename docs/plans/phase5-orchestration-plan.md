# Phase 5 Orchestration Plan: Messaging, Privacy, and Trust

**Date:** 2026-02-22  
**Phase Goal:** Customers and vendors can communicate in real time within booking context, with privacy protections and fair reviews

## Current State Summary

### Existing Implementation ✅
| Component | Status | Location |
|-----------|--------|----------|
| Messaging Service | ✅ Complete | `src/services/messaging.ts` |
| Reviews Service | ✅ Complete | `src/services/reviews.ts` |
| Privacy Utilities | ✅ Complete | `src/lib/privacy.ts` |
| Realtime Hook | ✅ Complete | `src/features/messaging/use-messages-realtime.ts` |
| Review Hook | ✅ Complete | `src/features/reviews/use-review-eligibility.ts` |
| Database Schema | ✅ Complete | `messages` and `reviews` tables with RLS |
| Mock Messages Page | ⚠️ Placeholder | `src/app/(shared)/messages/[bookingId]/page.tsx` |

### Missing Implementation ❌
| Component | Status | Needed For |
|-----------|--------|------------|
| Messages API Routes | ❌ Missing | REST endpoints for fetch/send/read |
| Reviews API Routes | ❌ Missing | REST endpoints for eligibility/submit/status |
| Contact Masking API | ❌ Missing | Privacy-safe profile endpoints |
| Realtime Chat UI | ❌ Missing | Production-ready messaging interface |
| Review UI Components | ❌ Missing | Double-blind review forms and display |

---

## Work Package Breakdown

### WP1: Messages API Routes
**Package ID:** WP1  
**Title:** REST API Endpoints for Messaging  
**Requirements Covered:** MSG-01, MSG-02  
**Estimated Effort:** Medium  

#### Files to Create
| File | Purpose |
|------|---------|
| `src/app/api/messages/route.ts` | GET (fetch messages), POST (send message) |
| `src/app/api/messages/read/route.ts` | POST (mark messages as read) |
| `src/app/api/messages/unread/route.ts` | GET (unread count for booking) |

#### Files to Modify
| File | Changes |
|------|---------|
| None | All new files |

#### Dependencies
- **Blocks:** WP2, WP3 (Realtime Integration and Chat UI)
- **Blocked By:** None (service layer exists)

#### Acceptance Criteria
1. [ ] `GET /api/messages?bookingId={id}&cursor={cursor}` returns paginated messages (20 per page)
2. [ ] `POST /api/messages` creates message with booking participant validation
3. [ ] `POST /api/messages/read` marks other party's messages as read
4. [ ] `GET /api/messages/unread?bookingId={id}` returns unread count
5. [ ] All endpoints validate user is booking participant (customer or vendor)
6. [ ] All endpoints return proper error codes (401, 403, 404, 500)
7. [ ] TypeScript types are strictly enforced

#### API Contract
```typescript
// GET /api/messages
interface MessagesResponse {
  messages: MessageWithSender[];
  hasMore: boolean;
  nextCursor?: string;
}

// POST /api/messages
interface SendMessageRequest {
  bookingId: string;
  content: string;
}

// POST /api/messages/read
interface MarkReadRequest {
  bookingId: string;
}

// GET /api/messages/unread
interface UnreadCountResponse {
  count: number;
}
```

---

### WP2: Reviews API Routes
**Package ID:** WP2  
**Title:** REST API Endpoints for Double-Blind Reviews  
**Requirements Covered:** PRIV-03, PRIV-04  
**Estimated Effort:** Medium  

#### Files to Create
| File | Purpose |
|------|---------|
| `src/app/api/reviews/eligibility/route.ts` | GET (check if user can review) |
| `src/app/api/reviews/route.ts` | POST (submit review) |
| `src/app/api/reviews/status/route.ts` | GET (double-blind status for booking) |

#### Files to Modify
| File | Changes |
|------|---------|
| None | All new files |

#### Dependencies
- **Blocks:** WP5 (Review UI Components)
- **Blocked By:** None (service layer exists)

#### Acceptance Criteria
1. [ ] `GET /api/reviews/eligibility?bookingId={id}` returns eligibility with reason
2. [ ] `POST /api/reviews` submits review and triggers reveal check
3. [ ] `GET /api/reviews/status?bookingId={id}` returns double-blind status
4. [ ] Eligibility check validates: booking PAID/COMPLETED + event date passed + not already reviewed
5. [ ] Review submission stores with `is_revealed: false` initially
6. [ ] Both parties must submit before reviews are revealed (or 7-day timeout)
7. [ ] All endpoints validate user is booking participant

#### API Contract
```typescript
// GET /api/reviews/eligibility
interface EligibilityResponse {
  canReview: boolean;
  reason?: string;
  hasAlreadyReviewed: boolean;
}

// POST /api/reviews
interface SubmitReviewRequest {
  bookingId: string;
  rating: number; // 1-5
  comment?: string;
}

// GET /api/reviews/status
interface ReviewStatusResponse {
  customerReviewed: boolean;
  vendorReviewed: boolean;
  bothSubmitted: boolean;
  daysSinceEvent: number;
  shouldReveal: boolean;
  customerReview?: ReviewEntity;
  vendorReview?: ReviewEntity;
}
```

---

### WP3: Realtime Chat UI
**Package ID:** WP3  
**Title:** Production-Ready Messaging Interface  
**Requirements Covered:** MSG-01, MSG-02, MSG-03, MSG-04  
**Estimated Effort:** Large  

#### Files to Create
| File | Purpose |
|------|---------|
| `src/components/messaging/chat-container.tsx` | Main chat layout component |
| `src/components/messaging/message-list.tsx` | Message list with virtualization |
| `src/components/messaging/message-bubble.tsx` | Individual message display |
| `src/components/messaging/message-input.tsx` | Input with send button |
| `src/components/messaging/read-receipt.tsx` | Read status indicator |
| `src/components/messaging/typing-indicator.tsx` | (Optional) Typing status |

#### Files to Modify
| File | Changes |
|------|---------|
| `src/app/(shared)/messages/[bookingId]/page.tsx` | Replace mock UI with real implementation |

#### Dependencies
- **Blocks:** None
- **Blocked By:** WP1 (Messages API Routes must be complete)

#### Acceptance Criteria
1. [ ] Messages load on page open with pagination (load more on scroll)
2. [ ] New messages appear in real-time via Supabase Realtime
3. [ ] Optimistic UI updates when sending (message appears immediately)
4. [ ] Read receipts show when other party has seen messages
5. [ ] Messages display sender name, timestamp, and content
6. [ ] Input has Enter-to-send, Shift+Enter for newline
7. [ ] Loading states for initial load and sending
8. [ ] Error handling with retry option
9. [ ] Responsive design (mobile-friendly)
10. [ ] Accessibility: ARIA labels, keyboard navigation, screen reader support

#### UI Requirements
- Message bubbles distinguish between "me" and "other"
- Timestamps formatted: "Today 10:32 AM", "Yesterday", "Feb 22"
- Read receipts: "Delivered" → "Read" status
- Empty state: "No messages yet. Start the conversation!"
- Scroll to bottom on new messages (unless user scrolled up)

---

### WP4: Contact Masking Integration
**Package ID:** WP4  
**Title:** Privacy-Safe Contact Display in Vendor/Booking Views  
**Requirements Covered:** PRIV-01, PRIV-02  
**Estimated Effort:** Small-Medium  

#### Files to Create
| File | Purpose |
|------|---------|
| `src/components/shared/contact-reveal-card.tsx` | Reusable contact display with masking |
| `src/app/api/bookings/[id]/contacts/route.ts` | API for privacy-safe contact info |

#### Files to Modify
| File | Changes |
|------|---------|
| `src/app/(customer)/bookings/[id]/page.tsx` | Add contact card for vendor |
| `src/app/(vendor)/bookings/[id]/page.tsx` | Add contact card for customer |
| `src/app/(shared)/vendors/[id]/page.tsx` | Mask phone if no active booking |

#### Dependencies
- **Blocks:** None
- **Blocked By:** None (privacy utilities exist)

#### Acceptance Criteria
1. [ ] Vendor phone masked ("****1234") until booking is PAID or COMPLETED
2. [ ] Customer phone masked until booking is PAID or COMPLETED
3. [ ] Contact reveal shows clear message: "Available after payment"
4. [ ] After payment, both parties see full contact info with tap-to-call
5. [ ] API endpoint returns only allowed contact info based on booking status
6. [ ] No contact data leaks in network responses for unpaid bookings

#### Masking Rules
```typescript
// Status: PENDING, ACCEPTED, REJECTED, EXPIRED, CANCELLED
// Phone: "Available after payment"
// Email: Hidden

// Status: PAID, COMPLETED
// Phone: "+91 98765 43210"
// Email: "vendor@example.com"
```

---

### WP5: Double-Blind Review UI
**Package ID:** WP5  
**Title:** Review Submission and Display Components  
**Requirements Covered:** PRIV-03, PRIV-04  
**Estimated Effort:** Medium  

#### Files to Create
| File | Purpose |
|------|---------|
| `src/components/reviews/review-form.tsx` | Star rating + comment form |
| `src/components/reviews/review-card.tsx` | Display individual review |
| `src/components/reviews/double-blind-status.tsx` | Show review state (pending/revealed) |
| `src/components/reviews/reviews-section.tsx` | Container for booking reviews |

#### Files to Modify
| File | Changes |
|------|---------|
| `src/app/(customer)/bookings/[id]/page.tsx` | Add review section |
| `src/app/(vendor)/bookings/[id]/page.tsx` | Add review section |

#### Dependencies
- **Blocks:** None
- **Blocked By:** WP2 (Reviews API Routes must be complete)

#### Acceptance Criteria
1. [ ] Review form shows only when eligible (event passed + paid/completed + not reviewed)
2. [ ] Form has 1-5 star rating with validation
3. [ ] Comment field is optional with character limit (500)
4. [ ] After submission, user sees "Review submitted - waiting for other party"
5. [ ] Double-blind status shows: "Customer reviewed ✓", "Vendor reviewed ⏳"
6. [ ] Reviews reveal only when both submitted OR 7 days after first review
7. [ ] Revealed reviews show rating, comment, reviewer name, date
8. [ ] Cannot review same booking twice
9. [ ] Clear messaging for ineligible states (event not passed, not paid, etc.)

#### Review Flow
```
Event Completed → Check Eligibility → Show Form → Submit
                                          ↓
                                    Awaiting Other Party
                                          ↓
                              Both Submit OR 7 Days Pass
                                          ↓
                                    Reviews Revealed
```

---

## Dependency Graph

```
┌─────────────────────────────────────────────────────────────┐
│  WP1: Messages API Routes          WP2: Reviews API Routes  │
│  (REST Endpoints)                  (REST Endpoints)         │
└──────────────┬──────────────────────────┬───────────────────┘
               │                          │
               ▼                          ▼
┌─────────────────────────┐    ┌─────────────────────────────┐
│  WP3: Realtime Chat UI  │    │  WP5: Double-Blind Review   │
│  (Production Interface) │    │  (Review Components)        │
└─────────────────────────┘    └─────────────────────────────┘
               │                          │
               │    ┌─────────────────┐   │
               └────┤ WP4: Contact    ├───┘
                    │ Masking         │
                    │ (Privacy Utils) │
                    └─────────────────┘
```

**Parallel Execution Groups:**
- **Group A (Parallel):** WP1, WP2, WP4 - No dependencies between them
- **Group B (After Group A):** WP3 (needs WP1), WP5 (needs WP2)

---

## Implementation Order

### Recommended Sequence
1. **Sprint 1:** WP1 + WP2 + WP4 (API layer and masking)
2. **Sprint 2:** WP3 (Chat UI) + WP5 (Review UI)

### Alternative (Maximum Parallelism)
- Assign WP1 to Agent A
- Assign WP2 to Agent B
- Assign WP4 to Agent C
- Once WP1 done, assign WP3 to Agent A
- Once WP2 done, assign WP5 to Agent B

---

## Testing Strategy

### Unit Tests (Per Package)
| Package | Test Coverage |
|---------|--------------|
| WP1 | API endpoint tests, auth validation, pagination |
| WP2 | Eligibility logic, double-blind reveal, edge cases |
| WP3 | Component rendering, optimistic updates, error states |
| WP4 | Masking logic, API responses, edge cases |
| WP5 | Form validation, submission flow, reveal states |

### Integration Tests (Post-Phase)
1. End-to-end message flow: Send → Receive → Read receipt
2. Review flow: Submit → Await → Reveal → Display
3. Privacy enforcement: Masked → Payment → Revealed

### Manual Testing Checklist
- [ ] Customer can message vendor in real-time
- [ ] Vendor sees messages without refresh
- [ ] Read receipts update when vendor opens chat
- [ ] Phone numbers masked until payment
- [ ] Reviews submit but don't show until both parties submit
- [ ] After 7 days, single review reveals automatically

---

## Success Criteria (Phase 5 Complete)

Per ROADMAP.md, these must be TRUE:

1. ✅ Customer and vendor can exchange messages in real time within a booking, with messages persisting across sessions
2. ✅ Read receipts show when the other party has seen a message
3. ✅ Vendor contact details are hidden until the booking is in PAID status
4. ✅ Reviews from both parties are hidden until both have submitted (double-blind reveal)

---

## Files Summary

### New Files (13 total)
```
src/app/api/messages/route.ts
src/app/api/messages/read/route.ts
src/app/api/messages/unread/route.ts
src/app/api/reviews/eligibility/route.ts
src/app/api/reviews/route.ts
src/app/api/reviews/status/route.ts
src/app/api/bookings/[id]/contacts/route.ts
src/components/messaging/chat-container.tsx
src/components/messaging/message-list.tsx
src/components/messaging/message-bubble.tsx
src/components/messaging/message-input.tsx
src/components/messaging/read-receipt.tsx
src/components/reviews/review-form.tsx
src/components/reviews/review-card.tsx
src/components/reviews/double-blind-status.tsx
src/components/reviews/reviews-section.tsx
src/components/shared/contact-reveal-card.tsx
```

### Modified Files (4 total)
```
src/app/(shared)/messages/[bookingId]/page.tsx
src/app/(customer)/bookings/[id]/page.tsx
src/app/(vendor)/bookings/[id]/page.tsx
src/app/(shared)/vendors/[id]/page.tsx
```

---

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| Realtime subscription limits | Medium | Implement pagination, unsubscribe on unmount |
| Contact data leak | High | Server-side masking only, never trust client |
| Review manipulation | Medium | Strict eligibility checks server-side |
| Race conditions in reveal | Low | Database transaction for reveal logic |

---

*Orchestration Plan created: 2026-02-22*  
*Phase 5 Status: Ready for Implementation*
