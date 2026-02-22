export const BOOKING_RESPONSE_WINDOW_HOURS = 12;

export const REFUND_RULES = [
  { label: "Within 24 hours of booking", refundPercent: 100, vendorPenaltyPercent: 0 },
  { label: "24-48 hours before event", refundPercent: 50, vendorPenaltyPercent: 15 },
  { label: "Less than 48 hours before event", refundPercent: 25, vendorPenaltyPercent: 25 },
  { label: "No-show", refundPercent: 0, vendorPenaltyPercent: 50 },
] as const;

export const SERVICE_TYPES = [
  "VENUE",
  "CATERING",
  "DECOR",
  "PHOTOGRAPHY",
  "DJ",
  "OTHER",
] as const;

export const ROLES = ["CUSTOMER", "VENDOR", "ADMIN"] as const;

export const BOOKING_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED_12H",
  "PAID",
  "VENDOR_CANCELLED",
  "CUSTOMER_CANCELLED",
  "COMPLETED",
  "DISPUTED",
] as const;
