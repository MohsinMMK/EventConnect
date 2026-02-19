import { z } from "zod";
import { SERVICE_TYPES } from "@/lib/constants";

export const createEventSchema = z.object({
  eventName: z.string().min(3).max(120),
  eventType: z.enum(["WEDDING", "CORPORATE", "BIRTHDAY", "OTHER"]),
  eventDate: z.string(),
  eventCity: z.string().min(2),
  eventAddress: z.string().min(5),
  estimatedGuests: z.number().int().positive(),
});

export const bookingRequestSchema = z.object({
  eventId: z.string().min(3),
  items: z
    .array(
      z.object({
        vendorId: z.string().min(3),
        serviceType: z.enum(SERVICE_TYPES),
        quotedPrice: z.number().positive(),
        notes: z.string().max(500).optional(),
      }),
    )
    .min(1),
});

export const customerCancelSchema = z.object({
  bookingId: z.string().min(3),
  reason: z.string().min(5).max(500),
});

// Phase 5: Messaging schemas
export const sendMessageSchema = z.object({
  bookingId: z.string().uuid(),
  content: z.string().min(1).max(2000),
});

export const markMessagesReadSchema = z.object({
  bookingId: z.string().uuid(),
});

// Phase 5: Review schemas
export const submitReviewSchema = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});
