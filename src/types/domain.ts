import { BOOKING_STATUSES, ROLES, SERVICE_TYPES } from "@/lib/constants";

export type Role = (typeof ROLES)[number];
export type ServiceType = (typeof SERVICE_TYPES)[number];
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
}

export interface VendorProfile {
  id: string;
  userId: string;
  businessName: string;
  businessType: ServiceType;
  description: string;
  serviceAreas: string[];
  pricingMin: number;
  pricingMax: number;
  totalMonthlySlots: number;
  usedMonthlySlots: number;
  reliabilityScore: number;
  isVerified: boolean;
  isSuspended: boolean;
  stripeConnectAccountId?: string;
  razorpayLinkedAccountId?: string;
  blockedDates: string[];
}

export interface EventEntity {
  id: string;
  customerId: string;
  eventName: string;
  eventType: "WEDDING" | "CORPORATE" | "BIRTHDAY" | "OTHER";
  eventDate: string;
  eventCity: string;
  eventAddress: string;
  estimatedGuests: number;
  status: "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  totalEstimatedCost: number;
}

export interface BookingEntity {
  id: string;
  eventId: string;
  customerId: string;
  vendorId: string;
  serviceType: ServiceType;
  status: BookingStatus;
  quotedPrice: number;
  finalPrice?: number;
  platformFeeAmount?: number;
  vendorPayoutAmount?: number;
  requestSentAt: string;
  expiresAt: string;
  respondedAt?: string;
  paidAt?: string;
  cancelledAt?: string;
  stripePaymentIntentId?: string;
  paymentGateway?: "razorpay" | "stripe";
  paymentGatewayOrderId?: string;
  cancellationReason?: string;
}

export interface PenaltyEntity {
  id: string;
  vendorId: string;
  bookingId: string;
  penaltyType: "CANCELLATION" | "NO_SHOW" | "SLA_BREACH";
  amount: number;
  amountRecovered: number;
  status: "OUTSTANDING" | "PARTIALLY_RECOVERED" | "RECOVERED" | "WAIVED";
}

export interface CartItem {
  id: string;
  vendorId: string;
  vendorName: string;
  serviceType: ServiceType;
  requestedDate: string;
  quotedPrice: number;
  notes?: string;
}

// Phase 5: Messaging entities
export interface MessageEntity {
  id: string;
  bookingId: string;
  senderId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

// Phase 5: Review entities
export interface ReviewEntity {
  id: string;
  bookingId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment: string | null;
  isRevealed: boolean;
  createdAt: string;
}
