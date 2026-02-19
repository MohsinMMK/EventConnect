import { Badge } from "@/components/ui/badge";
import type { BookingStatus } from "@/types/domain";

type BadgeVariant = "default" | "warning" | "success" | "danger" | "muted" | "outline" | "secondary";

const statusToVariant: Record<BookingStatus, BadgeVariant> = {
  PENDING: "warning",
  ACCEPTED: "default",
  REJECTED: "danger",
  EXPIRED_12H: "muted",
  PAID: "success",
  VENDOR_CANCELLED: "danger",
  CUSTOMER_CANCELLED: "muted",
  COMPLETED: "success",
  DISPUTED: "danger",
};

const statusLabels: Record<BookingStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  EXPIRED_12H: "Expired",
  PAID: "Paid",
  VENDOR_CANCELLED: "Vendor Cancelled",
  CUSTOMER_CANCELLED: "Customer Cancelled",
  COMPLETED: "Completed",
  DISPUTED: "Disputed",
};

interface BookingStatusBadgeProps {
  status: BookingStatus;
  showLabel?: boolean;
}

/**
 * BookingStatusBadge displays the booking status with appropriate styling
 * and accessible labeling
 */
export function BookingStatusBadge({ status, showLabel = true }: BookingStatusBadgeProps) {
  return (
    <Badge variant={statusToVariant[status]}>
      {showLabel ? statusLabels[status] : status.replace("_", " ")}
    </Badge>
  );
}
