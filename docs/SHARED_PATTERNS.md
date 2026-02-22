# EventConnect Shared Patterns

**Common utilities, patterns, and conventions for all implementation phases.**

> **Last updated:** February 22, 2026
> **Version:** 2.2.0

---

## Table of Contents

1. [Supabase Client Patterns](#supabase-client-patterns)
2. [TypeScript Strict Mode Patterns](#typescript-strict-mode-patterns)
3. [Next.js 16 App Router Patterns](#nextjs-16-app-router-patterns)
4. [Error Handling Patterns](#error-handling-patterns)
5. [Loading State Patterns](#loading-state-patterns)
6. [Toast Notification Patterns](#toast-notification-patterns)
7. [Form Validation Patterns](#form-validation-patterns)
8. [Realtime Subscription Patterns](#realtime-subscription-patterns)
9. [Service Layer Patterns](#service-layer-patterns)
10. [Server Action Patterns](#server-action-patterns)
11. [Payment Gateway Abstraction Patterns](#payment-gateway-abstraction-patterns)
12. [Stripe Integration Patterns](#stripe-integration-patterns)

---

## Supabase Client Patterns

### Browser vs Server Clients

```typescript
// src/lib/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";

// Singleton browser client
let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function getBrowserClient() {
  if (typeof window === "undefined") {
    throw new Error("getBrowserClient should only be called in browser environment");
  }
  
  if (!browserClient) {
    const env = getPublicEnv();
    browserClient = createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  
  return browserClient;
}
```

```typescript
// src/lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Handle case where cookies can't be set (e.g., during SSR)
          }
        },
      },
    }
  );
}
```

### Usage Guidelines

| Context | Client Type | Usage |
|---------|-------------|-------|
| Client Components | `getBrowserClient()` | Realtime subscriptions, user actions |
| Server Components | `createSupabaseServerClient()` | Data fetching, auth checks |
| Server Actions | `createSupabaseServerClient()` | Mutations, auth-required ops |
| Middleware | `createServerClient` (lightweight) | Route protection |
| Edge Functions | Direct `createClient` | API routes, webhooks |

### Type-Safe Queries with Relation Casting

```typescript
// Always use typed client
import type { Database } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DbClient = SupabaseClient<Database>;

// Repository functions with proper type casting for relations
export async function getBookingWithDetails(
  client: DbClient,
  bookingId: string
): Promise<BookingWithDetails | null> {
  const { data, error } = await client
    .from("bookings")
    .select(`
      *,
      event:event_id(*),
      vendor:vendor_id(*)
    `)
    .eq("id", bookingId)
    .single();
    
  if (error) throw error;
  if (!data) return null;
  
  // Cast relations (Supabase returns arrays for relations)
  const event = ((data.event as unknown) as Database["public"]["Tables"]["events"]["Row"][])?.[0];
  const vendor = ((data.vendor as unknown) as Database["public"]["Tables"]["vendors"]["Row"][])?.[0];
  
  return {
    ...data,
    event,
    vendor,
  };
}
```

---

## TypeScript Strict Mode Patterns

### Supabase Relation Type Casting

Supabase relations return arrays even for single relations. Use this pattern:

```typescript
// ❌ Wrong - Direct access fails type check
const eventDate = booking.event.event_date;

// ✅ Correct - Cast through unknown
const eventDate = new Date(
  ((booking.event as unknown) as { event_date: string }).event_date
);

// ✅ Better - Cast to array and access first element
const event = ((booking.event as unknown) as Event[])?.[0];
const eventDate = event?.event_date;
```

### JSON Field Casting

```typescript
// For JSON/JSONB columns in Supabase
interface BookingMetadata {
  dispute_reason?: string;
  cancellation_notes?: string;
  custom_fields?: Record<string, unknown>;
}

// Cast JSON fields
const metadata = (row.metadata as unknown) as BookingMetadata;
const disputeReason = metadata?.dispute_reason;
```

### Link Href Casting

Next.js 16 has strict RouteImpl typing. Cast hrefs when using string literals:

```typescript
// ❌ Type error with strict RouteImpl
<Link href="/explore">Explore</Link>

// ✅ Cast to any for string literals
<Link href={"/explore" as any}>Explore</Link>

// ✅ Use typed routes when available
import type { Route } from "next";
<Link href={"/explore" as Route}>Explore</Link>
```

### Safe Array Access

```typescript
// Use optional chaining for safe access
const firstItem = array?.[0];

// Type guard for non-null access
if (array && array.length > 0) {
  const first = array[0]; // TypeScript knows this is safe
}

// Nullish coalescing for defaults
const value = maybeUndefined ?? defaultValue;
```

### Function Return Types

Always specify return types for exported functions:

```typescript
// ✅ Explicit return type
export async function getVendorById(id: string): Promise<Vendor | null> {
  // Implementation
}

// ✅ Result type for operations that can fail
export interface Result<T> {
  data: T | null;
  error: { code: string; message: string } | null;
}

export async function createBooking(
  input: CreateBookingInput
): Promise<Result<Booking>> {
  // Implementation
}
```

---

## Next.js 16 App Router Patterns

### React Server Components (Default)

```typescript
// Server Component by default
// Can be async, fetch data directly
export default async function VendorPage({ params }: { params: { id: string } }) {
  const vendor = await getVendorById(params.id);
  
  if (!vendor) {
    notFound();
  }
  
  return <VendorDetails vendor={vendor} />;
}
```

### Client Components

Add `"use client"` when using:
- React hooks (useState, useEffect, useContext)
- Browser APIs (window, document, localStorage)
- Event handlers (onClick, onSubmit)
- Context providers

```typescript
"use client";

import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <button onClick={() => setCount(c => c + 1)}>
      Count: {count}
    </button>
  );
}
```

### Suspense Boundaries

Required for components using `useSearchParams()`:

```typescript
// page.tsx
import { Suspense } from "react";
import { SearchResults } from "./search-results";
import { SearchSkeleton } from "./search-skeleton";

export default function SearchPage() {
  return (
    <div>
      <h1>Search</h1>
      <Suspense fallback={<SearchSkeleton />}>
        <SearchResults />
      </Suspense>
    </div>
  );
}

// search-results.tsx
"use client";

import { useSearchParams } from "next/navigation";

export function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get("q");
  
  // Fetch and display results
}
```

### Server Actions

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// ❌ Don't export types from "use server" files
// export type ActionResult = { ... }; // ERROR!

// ✅ Return consistent shape
export async function updateVendorProfile(formData: FormData) {
  try {
    const supabase = await createSupabaseServerClient();
    
    // Auth check
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in" } };
    }
    
    // Update logic
    const { error } = await supabase
      .from("vendors")
      .update({ /* ... */ })
      .eq("user_id", user.id);
    
    if (error) throw error;
    
    // Revalidate cache
    revalidatePath("/vendor/dashboard");
    
    return { success: true, data: { updatedAt: new Date().toISOString() } };
  } catch (err) {
    return { 
      success: false, 
      error: { code: "SERVER_ERROR", message: "Failed to update profile" } 
    };
  }
}
```

### Type Exports from Server Actions

Move types to a separate file:

```typescript
// actions-types.ts
export interface UpdateProfileResult {
  success: boolean;
  data?: { updatedAt: string };
  error?: { code: string; message: string };
}

// actions.ts
"use server";
import type { UpdateProfileResult } from "./actions-types";
// ... implementation
```

### Metadata API

```typescript
// Static metadata
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "EventConnect - Event Services Marketplace",
  description: "Find and book the best event vendors for your special occasions",
};

// Dynamic metadata
export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const vendor = await getVendorById(params.id);
  
  return {
    title: vendor ? `${vendor.businessName} - EventConnect` : "Vendor Not Found",
    description: vendor?.description,
  };
}
```

---

## Error Handling Patterns

### Standard Error Result

```typescript
// src/lib/errors.ts

export interface AppError {
  code: string;
  message: string;
  details?: string;
  phase: string;
}

export interface Result<T> {
  data: T | null;
  error: AppError | null;
}

export function success<T>(data: T): Result<T> {
  return { data, error: null };
}

export function failure<T>(code: string, message: string, phase: string): Result<T> {
  return { 
    data: null, 
    error: { code, message, phase } 
  };
}
```

### Service Layer Error Handling

```typescript
// Pattern: All service methods return Result<T>

export class BookingService {
  async getById(id: string): Promise<Result<BookingEntity>> {
    try {
      const { data, error } = await this.db
        .from("bookings")
        .select("*")
        .eq("id", id)
        .single();
        
      if (error) {
        return failure("DB_ERROR", error.message, "Phase 1");
      }
      
      return success(mapBookingFromDb(data));
    } catch (err) {
      return failure("UNKNOWN_ERROR", String(err), "Phase 1");
    }
  }
}
```

### Server Action Error Handling

```typescript
// src/app/(customer)/actions/submit-request.ts
"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { bookingRequestSchema } from "@/lib/validation/schemas";

export async function submitBookingRequest(formData: FormData) {
  try {
    // 1. Validate input
    const parsed = bookingRequestSchema.safeParse({
      eventId: formData.get("eventId"),
      // ...
    });
    
    if (!parsed.success) {
      return { 
        success: false, 
        error: { code: "VALIDATION_ERROR", message: "Invalid input" } 
      };
    }
    
    // 2. Execute
    const supabase = await createSupabaseServerClient();
    const result = await bookingService.create(supabase, parsed.data);
    
    if (result.error) {
      return { success: false, error: result.error };
    }
    
    // 3. Revalidate
    revalidatePath("/my-events");
    
    return { success: true, data: result.data };
    
  } catch (err) {
    console.error("submitBookingRequest error:", err);
    return { 
      success: false, 
      error: { code: "SERVER_ERROR", message: "Something went wrong" } 
    };
  }
}
```

### UI Error Handling

```typescript
// Component pattern
"use client";

import { useTransition, useState } from "react";

export function BookingForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  
  const handleSubmit = async (formData: FormData) => {
    setError(null);
    
    startTransition(async () => {
      const result = await submitBookingRequest(formData);
      
      if (!result.success) {
        setError(result.error.message);
        console.error("Booking failed:", result.error);
        return;
      }
      
      // Success
      toast.success("Booking request sent!");
      router.push("/my-events");
    });
  };
  
  return (
    <form action={handleSubmit}>
      {error && <ErrorAlert message={error} />}
      {/* form fields */}
    </form>
  );
}
```

---

## Loading State Patterns

### Server Components

```typescript
// Use React Suspense boundaries
import { Suspense } from "react";
import { BookingsListSkeleton } from "@/components/skeletons";

export default function MyEventsPage() {
  return (
    <div>
      <h1>My Events</h1>
      <Suspense fallback={<BookingsListSkeleton />}>
        <BookingsList />
      </Suspense>
    </div>
  );
}
```

### Client Components with TanStack Query

```typescript
// src/hooks/use-bookings.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useBookings(eventId: string) {
  return useQuery({
    queryKey: ["bookings", eventId],
    queryFn: () => fetchBookings(eventId),
    staleTime: 30 * 1000, // 30 seconds
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createBooking,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
}
```

### Loading State Guidelines

| Scenario | Pattern | Duration Threshold |
|----------|---------|-------------------|
| Initial page load | Suspense + Skeleton | - |
| Data refresh | Spinner in button/row | < 500ms |
| Mutation | Button disabled + spinner | - |
| Navigation | Progress bar (top) | > 300ms |
| Long operation | Full-screen overlay | > 2s |

---

## Toast Notification Patterns

### Using Sonner (Recommended)

```typescript
// src/lib/toast.ts
import { toast } from "sonner";

export const notify = {
  success: (message: string) => {
    toast.success(message, { duration: 4000 });
  },
  
  error: (message: string, error?: unknown) => {
    console.error(message, error);
    toast.error(message, { duration: 6000 });
  },
  
  loading: <T>(
    promise: Promise<T>,
    messages: { loading: string; success: string; error: string }
  ) => {
    return toast.promise(promise, messages);
  },
  
  action: (message: string, action: { label: string; onClick: () => void }) => {
    toast(message, {
      action,
      duration: 10000,
    });
  },
};
```

### Toast Patterns by Context

```typescript
// Form submission
const handleSubmit = async () => {
  const promise = submitBooking(formData);
  
  notify.loading(promise, {
    loading: "Sending booking request...",
    success: "Request sent! Vendor will respond within 12 hours.",
    error: "Failed to send request. Please try again.",
  });
};

// Background operation
const handleCancel = async () => {
  try {
    await cancelBooking(bookingId);
    notify.success("Booking cancelled successfully");
  } catch (err) {
    notify.error("Could not cancel booking", err);
  }
};

// With undo action
const handleRemoveFromCart = (itemId: string) => {
  removeItem(itemId);
  
  notify.action("Item removed from cart", {
    label: "Undo",
    onClick: () => restoreItem(itemId),
  });
};
```

---

## Form Validation Patterns

### Zod Schema Definitions

```typescript
// src/lib/validation/schemas.ts
import { z } from "zod";
import { SERVICE_TYPES } from "@/lib/constants";

// Base schemas
export const idSchema = z.string().uuid();

export const priceSchema = z.number().int().positive().max(10_000_000);

// Domain schemas
export const createEventSchema = z.object({
  eventName: z.string().min(3, "Event name must be at least 3 characters").max(120),
  eventType: z.enum(["WEDDING", "CORPORATE", "BIRTHDAY", "OTHER"]),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  eventCity: z.string().min(2, "City name is required"),
  eventAddress: z.string().min(5, "Address is required"),
  estimatedGuests: z.number().int().positive().max(5000),
});

export const bookingRequestSchema = z.object({
  eventId: idSchema,
  items: z.array(
    z.object({
      vendorId: idSchema,
      serviceType: z.enum(SERVICE_TYPES),
      quotedPrice: priceSchema,
      notes: z.string().max(500).optional(),
    })
  ).min(1, "At least one item is required"),
});

// Type inference
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;
```

### React Hook Form Integration

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createEventSchema, type CreateEventInput } from "@/lib/validation/schemas";

export function CreateEventForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventInput>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      eventType: "WEDDING",
    },
  });
  
  const onSubmit = async (data: CreateEventInput) => {
    const result = await createEventAction(data);
    if (result.success) {
      router.push("/my-events");
    }
  };
  
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div>
        <label>Event Name</label>
        <input {...register("eventName")} />
        {errors.eventName && (
          <span className="text-red-500">{errors.eventName.message}</span>
        )}
      </div>
      
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating..." : "Create Event"}
      </button>
    </form>
  );
}
```

### Server-Side Validation

```typescript
// Always validate on server, even if client validates
export async function createEventAction(formData: FormData) {
  const rawData = Object.fromEntries(formData);
  
  const parsed = createEventSchema.safeParse(rawData);
  
  if (!parsed.success) {
    // Format Zod errors for UI
    const fieldErrors = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      errors: fieldErrors,
    };
  }
  
  // Continue with validated data
  const { data } = parsed;
  // ...
}
```

---

## Realtime Subscription Patterns

### Channel Naming Conventions

```
booking:{bookingId}      - Single booking updates
user:{userId}:bookings   - User's booking list
vendor:{vendorId}:requests - Incoming vendor requests
admin:disputes           - Admin dispute feed
```

### Subscription Hook

```typescript
// src/features/bookings/use-booking-realtime.ts
import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

export function useBookingRealtime(
  bookingId: string,
  onUpdate: (booking: BookingEntity) => void
) {
  useEffect(() => {
    const supabase = getBrowserClient();
    
    const channel = supabase
      .channel(`booking:${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "bookings",
          filter: `id=eq.${bookingId}`,
        },
        (payload) => {
          onUpdate(payload.new as BookingEntity);
        }
      )
      .subscribe();
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookingId, onUpdate]);
}
```

### Realtime + TanStack Query Integration

```typescript
// src/hooks/use-booking-with-realtime.ts
import { useQuery, useQueryClient } from "@tanstack/react-query";

export function useBookingWithRealtime(bookingId: string) {
  const queryClient = useQueryClient();
  
  const query = useQuery({
    queryKey: ["booking", bookingId],
    queryFn: () => fetchBooking(bookingId),
  });
  
  useBookingRealtime(bookingId, (updatedBooking) => {
    // Update cache with realtime data
    queryClient.setQueryData(["booking", bookingId], updatedBooking);
    
    // Also invalidate related queries
    queryClient.invalidateQueries({ queryKey: ["bookings"] });
  });
  
  return query;
}
```

### Presence for Typing Indicators

```typescript
// src/features/messages/use-typing-presence.ts
export function useTypingPresence(bookingId: string, userId: string) {
  useEffect(() => {
    const supabase = getBrowserClient();
    
    const channel = supabase.channel(`typing:${bookingId}`);
    
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        // Process typing users
      })
      .subscribe();
    
    // Send typing indicator
    const sendTyping = () => {
      channel.track({ user_id: userId, typing_at: new Date().toISOString() });
    };
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookingId, userId]);
}
```

---

## Service Layer Patterns

### Service Class Structure

```typescript
// src/services/bookings.ts
import type { DbClient } from "@/lib/supabase/repository";
import type { Database } from "@/lib/supabase/types";

export class BookingService {
  constructor(private db: DbClient) {}
  
  // Queries
  async getById(id: string): Promise<Result<BookingEntity>>
  async getByEventId(eventId: string): Promise<Result<BookingEntity[]>>
  async getByVendorId(vendorId: string): Promise<Result<BookingEntity[]>>
  
  // Mutations
  async create(input: CreateBookingInput): Promise<Result<BookingEntity>>
  async updateStatus(id: string, status: BookingStatus): Promise<Result<BookingEntity>>
  async cancel(id: string, reason: string): Promise<Result<BookingEntity>>
  
  // Domain operations
  async transitionState(
    id: string, 
    targetStatus: BookingStatus,
    context: TransitionContext
  ): Promise<Result<BookingEntity>>
}

// Singleton instance for server usage
export const bookingService = new BookingService(/* db client */);
```

### Repository Pattern

```typescript
// src/lib/supabase/repository.ts

export interface Repository<T, CreateInput, UpdateInput> {
  findById(id: string): Promise<Result<T>>;
  findMany(filters: Record<string, unknown>): Promise<Result<T[]>>;
  create(data: CreateInput): Promise<Result<T>>;
  update(id: string, data: UpdateInput): Promise<Result<T>>;
  delete(id: string): Promise<Result<void>>;
}

// Generic repository implementation
export function createRepository<T, C, U>(
  db: DbClient,
  table: keyof Database["public"]["Tables"],
  mapper: {
    fromDb: (row: unknown) => T;
    toDb: (input: C) => unknown;
  }
): Repository<T, C, U> {
  return {
    async findById(id: string) {
      const { data, error } = await db
        .from(table)
        .select("*")
        .eq("id", id)
        .single();
        
      if (error) return failure("DB_ERROR", error.message, "Phase 1");
      return success(mapper.fromDb(data));
    },
    // ... other methods
  };
}
```

### Data Mapping Pattern

```typescript
// Always separate DB schema from domain types

// From DB to Domain
export function mapBookingFromDb(row: Database["public"]["Tables"]["bookings"]["Row"]): BookingEntity {
  return {
    id: row.id,
    eventId: row.event_id,
    customerId: row.customer_id,
    vendorId: row.vendor_id,
    serviceType: row.service_type,
    status: row.status,
    quotedPrice: row.quoted_price,
    finalPrice: row.final_price ?? undefined,
    platformFeeAmount: row.platform_fee_amount ?? undefined,
    vendorPayoutAmount: row.vendor_payout_amount ?? undefined,
    requestSentAt: row.request_sent_at,
    expiresAt: row.expires_at,
    respondedAt: row.responded_at ?? undefined,
    paidAt: row.paid_at ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
  };
}

// From Domain to DB
export function mapBookingToDb(entity: Partial<BookingEntity>): Database["public"]["Tables"]["bookings"]["Update"] {
  return {
    event_id: entity.eventId,
    customer_id: entity.customerId,
    vendor_id: entity.vendorId,
    service_type: entity.serviceType,
    status: entity.status,
    quoted_price: entity.quotedPrice,
    final_price: entity.finalPrice,
    // ...
  };
}
```

---

## Server Action Patterns

### Action File Structure

```typescript
// src/app/(customer)/actions/submit-request.ts
"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { bookingRequestSchema } from "@/lib/validation/schemas";
import { BookingService } from "@/services/bookings";

// 1. Input validation
// 2. Authorization check
// 3. Business logic execution
// 4. Cache revalidation
// 5. Return result

export async function submitBookingRequest(formData: FormData) {
  // 1. Validate
  const parsed = bookingRequestSchema.safeParse({
    eventId: formData.get("eventId"),
    items: JSON.parse(formData.get("items") as string),
  });
  
  if (!parsed.success) {
    return { success: false, error: { code: "VALIDATION_ERROR", message: "Invalid input" } };
  }
  
  // 2. Auth check
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: { code: "UNAUTHORIZED", message: "Please sign in" } };
  }
  
  // 3. Execute
  const bookingService = new BookingService(supabase);
  const result = await bookingService.create({
    ...parsed.data,
    customerId: user.id,
  });
  
  if (result.error) {
    return { success: false, error: result.error };
  }
  
  // 4. Revalidate
  revalidatePath("/my-events");
  revalidatePath(`/my-events/${parsed.data.eventId}`);
  
  // 5. Return
  return { success: true, data: result.data };
}
```

### Action Result Type

```typescript
// src/lib/actions/types.ts

export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string; fieldErrors?: Record<string, string[]> } };

// Helper for consistent returns
export function actionSuccess<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function actionError(
  code: string, 
  message: string, 
  fieldErrors?: Record<string, string[]>
): ActionResult<never> {
  return { success: false, error: { code, message, fieldErrors } };
}
```

### Using Actions in Components

```typescript
"use client";

import { useTransition } from "react";
import { submitBookingRequest } from "./actions";

export function BookingForm() {
  const [isPending, startTransition] = useTransition();
  
  const handleSubmit = async (formData: FormData) => {
    startTransition(async () => {
      const result = await submitBookingRequest(formData);
      
      if (result.success) {
        toast.success("Request submitted!");
        router.push("/my-events");
      } else {
        // Handle field-specific errors
        if (result.error.fieldErrors) {
          Object.entries(result.error.fieldErrors).forEach(([field, errors]) => {
            form.setError(field as any, { message: errors[0] });
          });
        } else {
          toast.error(result.error.message);
        }
      }
    });
  };
  
  return (
    <form action={handleSubmit}>
      {/* fields */}
      <button disabled={isPending}>
        {isPending ? "Submitting..." : "Submit Request"}
      </button>
    </form>
  );
}
```

---

## Payment Gateway Abstraction Patterns

### Gateway Interface

Both Razorpay (primary) and Stripe (fallback) implement `PaymentGateway`:

```typescript
// src/services/payment-gateway-types.ts
export interface PaymentGateway {
  readonly type: GatewayType; // "razorpay" | "stripe"
  createOrder(params: CreateOrderParams): Promise<GatewayOrder>;
  createRefund(params: RefundParams): Promise<GatewayRefund>;
  createTransfer(params: TransferParams): Promise<GatewayTransfer>;
  onboardVendor(params: VendorOnboardParams): Promise<VendorOnboardResult>;
}
```

### Gateway Resolution

```typescript
import { getPaymentGateway, resolveGatewayType } from "@/services/gateway-factory";

// Resolve based on vendor's onboarded gateway
const gatewayType = resolveGatewayType({
  razorpayLinkedAccountId: vendor.razorpay_linked_account_id,
  stripeConnectAccountId: vendor.stripe_connect_account_id,
});

const gateway = getPaymentGateway(gatewayType);
const order = await gateway.createOrder({ ... });
```

### Razorpay Lazy Initialization

```typescript
// src/services/razorpay.ts — same Proxy pattern as stripe.ts
export const razorpay = new Proxy({} as Razorpay, {
  get(_, prop) {
    const client = getRazorpay(); // lazy init
    const value = (client as any)[prop];
    return typeof value === "function" ? value.bind(client) : value;
  },
});
```

### Shared Payment Orchestrator

Both webhooks delegate to `processPaymentSuccess()`:

```typescript
import { processPaymentSuccess } from "@/services/payment-orchestrator";

// In Stripe webhook:
await processPaymentSuccess({
  bookingId, gatewayPaymentId: pi.id, gateway: "stripe",
  grossAmountPaisa: pi.amount, vendorAccountId, sourceTransactionId,
});

// In Razorpay webhook:
await processPaymentSuccess({
  bookingId, gatewayPaymentId: payment.id, gateway: "razorpay",
  grossAmountPaisa: payment.amount, vendorAccountId,
});
```

### Refund Tier Calculation (Spec)

```typescript
import { calculateCustomerRefund, calculateVendorPenalty, calculateHoursBeforeEvent } from "@/services/payments";

const hoursBeforeEvent = calculateHoursBeforeEvent(eventDate);
const refund = calculateCustomerRefund(amountPaisa, hoursBeforeEvent);
const penalty = calculateVendorPenalty(amountPaisa, hoursBeforeEvent);
// >48h: 100% refund, 0% penalty
// 24-48h: 50% refund, 15% penalty
// <24h: 25% refund, 25% penalty
// No-show: 0% refund, 50% penalty
```

### Vendor Debt Cap

```typescript
// Enforced in ledger.ts createPenalty()
// Max ₹50,000 outstanding — throws if exceeded
await createPenalty({ vendorId, bookingId, penaltyType: "CANCELLATION", amount });
```

---

## Stripe Integration Patterns

### Lazy Initialization (Build-Safe)

```typescript
// src/services/stripe.ts
import Stripe from "stripe";

// Lazy initialization to avoid build-time errors
let _stripe: Stripe | null = null;

function getStripe(): Stripe {
  if (_stripe) return _stripe;
  
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY environment variable");
  }
  
  _stripe = new Stripe(secretKey, {
    apiVersion: "2026-01-28.clover",
    typescript: true,
  });
  
  return _stripe;
}

// Export proxy for backwards compatibility
export const stripe = new Proxy({} as Stripe, {
  get(_, prop: string | symbol) {
    const client = getStripe();
    const value = ((client as unknown) as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});
```

### Payment Intent with Split Payments

```typescript
export async function createPaymentIntent(params: {
  amount: number; // in paisa (smallest currency unit)
  currency?: string;
  vendorConnectAccountId: string;
  customerEmail?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}) {
  const { amount, currency = "inr", vendorConnectAccountId, customerEmail, metadata, idempotencyKey } = params;

  // Calculate platform fee (12% default)
  const platformFee = Math.round((amount * PLATFORM_FEE_PERCENT) / 100);

  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount,
      currency,
      automatic_payment_methods: { enabled: true },
      application_fee_amount: platformFee,
      transfer_data: {
        destination: vendorConnectAccountId,
      },
      receipt_email: customerEmail,
      metadata: {
        ...metadata,
        platform_fee_percent: String(PLATFORM_FEE_PERCENT),
        platform_fee_amount: String(platformFee),
      },
    },
    { idempotencyKey }
  );

  return paymentIntent;
}
```

### Webhook Handler

```typescript
// src/app/api/webhooks/stripe/route.ts
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { stripe } from "@/services/stripe";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get("stripe-signature");
  
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }
  
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Invalid signature" }, 
      { status: 400 }
    );
  }
  
  // Handle events
  switch (event.type) {
    case "payment_intent.succeeded":
      await handlePaymentSuccess(event.data.object);
      break;
    case "payment_intent.payment_failed":
      await handlePaymentFailure(event.data.object);
      break;
    // ... other events
  }
  
  return NextResponse.json({ received: true });
}
```

---

## Pattern Adoption by Phase

| Pattern | Phase 1 | Phase 2 | Phase 3 | Phase 4 | Phase 5 | Phase 6+ |
|---------|:-------:|:-------:|:-------:|:-------:|:-------:|:--------:|
| Supabase Client | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| TypeScript Strict | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Next.js 16 Patterns | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Error Handling | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Loading States | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Toast Notifications | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Form Validation | ✅ | ✅ | ✅ | ✅ | - | - |
| Realtime | - | - | - | - | ✅ | - |
| Service Layer | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Server Actions | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Payment Gateway    | - | - | - | ✅ | - | - |
| Stripe Integration | - | - | - | ✅ | - | - |

**Legend:**
- ✅ = Required/Primary
- 🟡 = Enhancement
- - = Not applicable

---

## Auth Callback Pattern

### Supabase Auth Code Exchange

For email confirmation, password reset, and OAuth flows, Supabase redirects users to a callback URL with a `code` query parameter. This code must be exchanged for a session server-side.

```typescript
// src/app/auth/callback/route.ts
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const response = NextResponse.redirect(`${origin}${next}`);

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.headers
              .get("cookie")
              ?.split("; ")
              .map((c) => {
                const [name, ...rest] = c.split("=");
                return { name, value: rest.join("=") };
              }) ?? [];
          },
          setAll(cookiesToSet) {
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set(name, value, options);
            }
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
```

### Middleware Public Route Matching

When using `startsWith` to match public routes, never include `"/"` as a pattern — it matches everything. Use exact match for root:

```typescript
// ❌ Wrong — matches ALL routes
if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) { ... }

// ✅ Correct — exact match for root, startsWith for others
if (pathname === "/" || PUBLIC_ROUTES.slice(1).some((r) => pathname.startsWith(r))) { ... }
```

### Role-Based Post-Login Redirect

Return role info from `signIn` so the client can redirect appropriately:

```typescript
// Server action returns role
return {
  success: true,
  role: userData?.role,           // "CUSTOMER" | "VENDOR" | "ADMIN"
  onboardingCompleted: userData?.onboarding_completed ?? true,
};

// Client uses role for redirect
if (result.role === "VENDOR") {
  destination = result.onboardingCompleted ? "/vendor/dashboard" : "/vendor/onboarding";
} else if (result.role === "ADMIN") {
  destination = "/admin/dashboard";
} else {
  destination = "/explore";
}
```

### requireVendor() vs Vendor Profile

`requireVendor()` returns a `users` table row (with `profile` attached), **not** a `vendor_profiles` row. To access vendor-specific fields like `stripe_connect_account_id`, fetch the vendor profile separately:

```typescript
// ❌ Wrong — user row doesn't have stripeConnectAccountId
const vendor = await requireVendor();
vendor.stripeConnectAccountId; // always undefined

// ✅ Correct — fetch vendor profile by user ID
const user = await requireVendor();
const vendorProfile = await getVendorByUserId(user.id);
vendorProfile?.stripeConnectAccountId; // actual value from vendor_profiles
```

---

## Common Build Errors & Solutions

### Type Exports from "use server"

**Error:** `"use server" files cannot export types`

**Solution:** Move types to separate file:
```typescript
// types.ts
export interface MyType { ... }

// actions.ts
"use server";
import type { MyType } from "./types";
```

### Supabase Relation Type Errors

**Error:** `Conversion of type 'X[]' to type 'X' may be a mistake`

**Solution:** Use `as unknown as` casting:
```typescript
const event = ((booking.event as unknown) as Event[])?.[0];
```

### useSearchParams Without Suspense

**Error:** `useSearchParams() should be wrapped in a suspense boundary`

**Solution:** Wrap component in Suspense:
```tsx
<Suspense fallback={<Loading />}>
  <ComponentUsingSearchParams />
</Suspense>
```

### Stripe Environment Variable Errors

**Error:** `Missing STRIPE_SECRET_KEY environment variable`

**Solution:** Use lazy initialization pattern (see Stripe Integration Patterns)

---

## Document Maintenance

- **Add new patterns** when they are used in 2+ places
- **Update patterns** when best practices evolve
- **Deprecate patterns** with migration guide when superseded

Last updated: February 22, 2026
