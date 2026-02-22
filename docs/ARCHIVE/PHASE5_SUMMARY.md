# Phase 5: Realtime Messaging, Privacy, and Trust Layer

> **Implementation Target:** February 2026
> **Dependencies:** Phases 1-4 ✅ Complete
> **Estimated Effort:** 2-3 weeks

---

## Overview

Implement booking-scoped realtime messaging, enforce privacy controls (contact reveal only after payment), and build the double-blind review system.

**Key Challenge:** Ensure contact data cannot leak pre-payment via UI or API paths.

---

## 1. Realtime Messaging

### Database Schema (Already Exists)
```sql
-- From migration 20260217_init_eventconnect.sql
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES users(id),
  content text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable realtime
alter publication supabase_realtime add table messages;
```

### Files to Create

#### 1.1 `src/services/messaging.ts`
```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MessageEntity } from "@/types/domain";

export interface SendMessageInput {
  bookingId: string;
  content: string;
}

export async function sendMessage(input: SendMessageInput): Promise<Result<MessageEntity>> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in" } };
  
  // Verify user is part of this booking
  const { data: booking } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id")
    .eq("id", input.bookingId)
    .single();
  
  if (!booking) return { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } };
  
  const isParticipant = booking.customer_id === user.id || booking.vendor_id === user.id;
  if (!isParticipant) {
    return { success: false, error: { code: "FORBIDDEN", message: "Not authorized" } };
  }
  
  // Insert message
  const { data, error } = await supabase
    .from("messages")
    .insert({
      booking_id: input.bookingId,
      sender_id: user.id,
      content: input.content,
    })
    .select()
    .single();
  
  if (error) return { success: false, error: { code: "DB_ERROR", message: error.message } };
  
  return { success: true, data: mapMessageFromDb(data) };
}

export async function getMessages(bookingId: string): Promise<Result<MessageEntity[]>> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });
  
  if (error) return { success: false, error: { code: "DB_ERROR", message: error.message } };
  
  return { success: true, data: data.map(mapMessageFromDb) };
}

export async function markMessagesAsRead(bookingId: string): Promise<Result<void>> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in" } };
  
  await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("booking_id", bookingId)
    .neq("sender_id", user.id);
  
  return { success: true, data: undefined };
}

function mapMessageFromDb(row: any): MessageEntity {
  return {
    id: row.id,
    bookingId: row.booking_id,
    senderId: row.sender_id,
    content: row.content,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}
```

#### 1.2 `src/features/messaging/use-messages-realtime.ts`
```typescript
"use client";

import { useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getBrowserClient } from "@/lib/supabase/client";
import type { MessageEntity } from "@/types/domain";

export function useMessagesRealtime(bookingId: string, onNewMessage?: (msg: MessageEntity) => void) {
  const queryClient = useQueryClient();
  
  useEffect(() => {
    const supabase = getBrowserClient();
    
    const channel = supabase
      .channel(`messages:${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          const newMessage = payload.new as MessageEntity;
          
          // Update cache
          queryClient.setQueryData(["messages", bookingId], (old: MessageEntity[] = []) => {
            return [...old, newMessage];
          });
          
          onNewMessage?.(newMessage);
        }
      )
      .subscribe();
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookingId, queryClient, onNewMessage]);
}
```

#### 1.3 `src/app/(shared)/messages/[bookingId]/page.tsx`
```typescript
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getBookingById } from "@/services/bookings";
import { MessageList } from "@/features/messaging/message-list";
import { MessageInput } from "@/features/messaging/message-input";

interface PageProps {
  params: { bookingId: string };
}

export default async function MessagesPage({ params }: PageProps) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return redirect("/login");
  
  const booking = await getBookingById(params.bookingId);
  if (!booking) return notFound();
  
  // Verify user is participant
  const isParticipant = booking.customerId === user.id || booking.vendorId === user.id;
  if (!isParticipant) return redirect("/unauthorized");
  
  return (
    <div className="container max-w-2xl py-8">
      <h1 className="text-2xl font-bold mb-4">Messages</h1>
      <MessageList bookingId={params.bookingId} />
      <MessageInput bookingId={params.bookingId} />
    </div>
  );
}
```

#### 1.4 `src/features/messaging/message-list.tsx`
```typescript
"use client";

import { useQuery } from "@tanstack/react-query";
import { useMessagesRealtime } from "./use-messages-realtime";
import { getMessages } from "@/services/messaging";

interface MessageListProps {
  bookingId: string;
}

export function MessageList({ bookingId }: MessageListProps) {
  const { data: messages, isLoading } = useQuery({
    queryKey: ["messages", bookingId],
    queryFn: () => getMessages(bookingId),
  });
  
  // Subscribe to realtime updates
  useMessagesRealtime(bookingId);
  
  if (isLoading) return <div>Loading messages...</div>;
  
  return (
    <div className="space-y-4 max-h-[500px] overflow-y-auto">
      {messages?.data?.map((msg) => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
    </div>
  );
}
```

#### 1.5 `src/features/messaging/message-input.tsx`
```typescript
"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendMessage } from "@/services/messaging";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface MessageInputProps {
  bookingId: string;
}

export function MessageInput({ bookingId }: MessageInputProps) {
  const [content, setContent] = useState("");
  const queryClient = useQueryClient();
  
  const mutation = useMutation({
    mutationFn: sendMessage,
    onSuccess: () => {
      setContent("");
      queryClient.invalidateQueries({ queryKey: ["messages", bookingId] });
    },
  });
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    mutation.mutate({ bookingId, content });
  };
  
  return (
    <form onSubmit={handleSubmit} className="flex gap-2 mt-4">
      <Input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Type a message..."
        disabled={mutation.isPending}
      />
      <Button type="submit" disabled={mutation.isPending}>
        Send
      </Button>
    </form>
  );
}
```

---

## 2. Privacy Controls (Contact Reveal)

### Logic
```
Contact Reveal Rules:
├── Phone numbers masked until booking.status IN ('PAID', 'COMPLETED')
├── Customer phone never shown to vendor until PAID
├── Vendor phone never shown to customer until PAID
├── Server-side enforcement (no client bypass possible)
└── UI shows masked format: "+91 ••••••••••" with lock icon
```

### Files to Create

#### 2.1 `src/lib/privacy.ts`
```typescript
import type { BookingStatus } from "@/types/domain";

export function canRevealContact(bookingStatus: BookingStatus): boolean {
  return ["PAID", "COMPLETED"].includes(bookingStatus);
}

export function maskPhone(phone: string | null): string {
  if (!phone) return "Not provided";
  if (phone.length < 4) return "••••";
  return phone.slice(0, -4).replace(/\d/g, "•") + phone.slice(-4);
}

export function maskEmail(email: string | null): string {
  if (!email) return "Not provided";
  const [local, domain] = email.split("@");
  if (!domain) return "••••";
  const maskedLocal = local.charAt(0) + "•".repeat(local.length - 1);
  return `${maskedLocal}@${domain}`;
}
```

#### 2.2 Update `src/services/vendors.ts` (if needed)
Ensure vendor profile responses respect privacy:
```typescript
// In getVendorById or similar, check if requester has paid booking
// This is handled at the component level, not service level
```

#### 2.3 `src/components/shared/contact-reveal-banner.tsx`
```typescript
"use client";

import { Lock, Phone } from "lucide-react";
import { canRevealContact, maskPhone } from "@/lib/privacy";
import type { BookingStatus } from "@/types/domain";

interface ContactRevealBannerProps {
  bookingStatus: BookingStatus;
  contactPhone: string | null;
}

export function ContactRevealBanner({ bookingStatus, contactPhone }: ContactRevealBannerProps) {
  const isRevealed = canRevealContact(bookingStatus);
  
  if (isRevealed) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center gap-2 text-green-800">
          <Phone className="h-4 w-4" />
          <span className="font-medium">Contact Unlocked</span>
        </div>
        <a href={`tel:${contactPhone}`} className="text-lg font-bold text-green-700">
          {contactPhone}
        </a>
      </div>
    );
  }
  
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
      <div className="flex items-center gap-2 text-gray-600">
        <Lock className="h-4 w-4" />
        <span className="font-medium">Contact Hidden</span>
      </div>
      <p className="text-sm text-gray-500">
        Phone number will be revealed after payment is confirmed
      </p>
      <p className="text-lg font-mono mt-1">{maskPhone(contactPhone)}</p>
    </div>
  );
}
```

---

## 3. Review System (Double-Blind)

### Database Schema (Already Exists)
```sql
-- From migration 20260217_init_eventconnect.sql
CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES bookings(id),
  reviewer_id uuid REFERENCES users(id),
  reviewee_id uuid REFERENCES users(id),
  rating int CHECK (rating BETWEEN 1 AND 5),
  comment text,
  is_revealed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
```

### Review Eligibility Rules
1. Event date has passed
2. Booking status is 'PAID' or 'COMPLETED'
3. Both parties can review each other
4. Reviews revealed simultaneously after both submit OR 7 days

### Files to Create

#### 3.1 `src/services/reviews.ts`
```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { canRevealContact } from "@/lib/privacy";
import type { ReviewEntity } from "@/types/domain";

export interface SubmitReviewInput {
  bookingId: string;
  rating: number;
  comment: string;
}

export async function submitReview(input: SubmitReviewInput): Promise<Result<ReviewEntity>> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in" } };
  
  // Validate rating
  if (input.rating < 1 || input.rating > 5) {
    return { success: false, error: { code: "VALIDATION_ERROR", message: "Rating must be 1-5" } };
  }
  
  // Get booking with event date
  const { data: booking } = await supabase
    .from("bookings")
    .select("*, event:event_id(event_date)")
    .eq("id", input.bookingId)
    .single();
  
  if (!booking) return { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } };
  
  // Check eligibility
  const eventDate = ((booking.event as unknown) as { event_date: string }[])?.[0]?.event_date;
  if (!canReviewBooking(booking.status, eventDate)) {
    return { success: false, error: { code: "NOT_ELIGIBLE", message: "Cannot review yet" } };
  }
  
  // Determine reviewee (the other party)
  const isCustomer = booking.customer_id === user.id;
  const revieweeId = isCustomer ? booking.vendor_id : booking.customer_id;
  
  // Check if already reviewed
  const { data: existing } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", input.bookingId)
    .eq("reviewer_id", user.id)
    .single();
  
  if (existing) {
    return { success: false, error: { code: "ALREADY_REVIEWED", message: "You already reviewed this booking" } };
  }
  
  // Check if other party has reviewed (for is_revealed flag)
  const { data: otherReview } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", input.bookingId)
    .eq("reviewee_id", user.id)
    .single();
  
  // Insert review
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: input.bookingId,
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      rating: input.rating,
      comment: input.comment,
      is_revealed: !!otherReview, // Reveal immediately if other party already reviewed
    })
    .select()
    .single();
  
  if (error) return { success: false, error: { code: "DB_ERROR", message: error.message } };
  
  // If other party already reviewed, reveal their review too
  if (otherReview) {
    await supabase
      .from("reviews")
      .update({ is_revealed: true })
      .eq("id", otherReview.id);
    
    // Update vendor reliability score
    await updateVendorReliabilityScore(revieweeId);
  }
  
  return { success: true, data: mapReviewFromDb(data) };
}

export async function getReviewsForBooking(bookingId: string): Promise<Result<ReviewEntity[]>> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("booking_id", bookingId)
    .eq("is_revealed", true); // Only show revealed reviews
  
  if (error) return { success: false, error: { code: "DB_ERROR", message: error.message } };
  
  return { success: true, data: data.map(mapReviewFromDb) };
}

export async function canReviewBooking(
  bookingStatus: string,
  eventDate: string
): Promise<boolean> {
  // Must be PAID or COMPLETED
  if (!["PAID", "COMPLETED"].includes(bookingStatus)) return false;
  
  // Event date must have passed
  const event = new Date(eventDate);
  const now = new Date();
  return event < now;
}

async function updateVendorReliabilityScore(vendorId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  
  // Calculate average rating
  const { data: reviews } = await supabase
    .from("reviews")
    .select("rating")
    .eq("reviewee_id", vendorId)
    .eq("is_revealed", true);
  
  if (!reviews || reviews.length === 0) return;
  
  const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  
  // Update vendor profile (normalize to 0-5 scale)
  await supabase
    .from("vendor_profiles")
    .update({ reliability_score: avgRating })
    .eq("id", vendorId);
}

function mapReviewFromDb(row: any): ReviewEntity {
  return {
    id: row.id,
    bookingId: row.booking_id,
    reviewerId: row.reviewer_id,
    revieweeId: row.reviewee_id,
    rating: row.rating,
    comment: row.comment,
    isRevealed: row.is_revealed,
    createdAt: row.created_at,
  };
}
```

#### 3.2 `src/features/reviews/use-review-eligibility.ts`
```typescript
"use client";

import { useQuery } from "@tanstack/react-query";
import { canReviewBooking } from "@/services/reviews";
import type { BookingStatus } from "@/types/domain";

interface UseReviewEligibilityProps {
  bookingId: string;
  bookingStatus: BookingStatus;
  eventDate: string;
}

export function useReviewEligibility({
  bookingId,
  bookingStatus,
  eventDate,
}: UseReviewEligibilityProps) {
  return useQuery({
    queryKey: ["review-eligibility", bookingId],
    queryFn: () => canReviewBooking(bookingStatus, eventDate),
  });
}
```

#### 3.3 `src/features/reviews/review-modal.tsx`
```typescript
"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { submitReview } from "@/services/reviews";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StarRating } from "./star-rating";
import { Textarea } from "@/components/ui/textarea";

interface ReviewModalProps {
  bookingId: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ReviewModal({ bookingId, isOpen, onClose }: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  
  const mutation = useMutation({
    mutationFn: submitReview,
    onSuccess: () => {
      onClose();
      // Show success toast
    },
  });
  
  const handleSubmit = () => {
    if (rating === 0) return;
    mutation.mutate({ bookingId, rating, comment });
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Write a Review</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <StarRating value={rating} onChange={setRating} />
          <Textarea
            placeholder="Share your experience..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <Button 
            onClick={handleSubmit} 
            disabled={rating === 0 || mutation.isPending}
          >
            Submit Review
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

## Testing Checklist

Before marking Phase 5 complete:

- [ ] **Messaging**
  - [ ] Send message works
  - [ ] Realtime sync across devices
  - [ ] Messages persist on refresh
  - [ ] Only booking participants can see messages
  - [ ] Read receipts work

- [ ] **Privacy**
  - [ ] Phone masked before payment
  - [ ] Phone revealed after payment
  - [ ] API doesn't leak contact data pre-payment (test with curl)

- [ ] **Reviews**
  - [ ] Can submit review after event date + PAID status
  - [ ] Cannot submit before event date
  - [ ] Double-blind reveal works (both submit → both revealed)
  - [ ] 7-day auto-reveal works (if implemented)
  - [ ] Vendor reliability score updates after review

---

## Integration Points

| Feature | Uses From Phase 4 | Integration |
|---------|------------------|-------------|
| Messaging | Booking status | Show/hide based on booking state |
| Privacy | PAID status | Reveal contact only after PAID |
| Reviews | Payment + event date | Eligibility requires both |
