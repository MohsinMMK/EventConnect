export const BOOKING_RESPONSE_WINDOW_HOURS = 12;

export const REFUND_RULES = [
  { label: ">14 days before event", refundPercent: 100 },
  { label: "7-14 days before event", refundPercent: 85 },
  { label: "<7 days before event", refundPercent: 50 },
  { label: "<48 hours before event", refundPercent: 0 },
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
