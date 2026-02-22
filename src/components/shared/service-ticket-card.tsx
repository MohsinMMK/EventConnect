"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageCircle, Phone, ShieldEllipsis } from "lucide-react";
import { VisuallyHidden } from "./visually-hidden";
import { BookingStatusBadge } from "@/components/shared/booking-status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { CancellationFrictionModal } from "@/components/shared/cancellation-friction-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { BookingEntity } from "@/types/domain";
import { calculateCustomerRefund } from "@/services/payments";
import { formatCurrencyInr } from "@/lib/utils";
import { PaymentButton } from "@/components/shared/payment-button";

interface ServiceTicketCardProps {
  booking: BookingEntity;
  vendorName: string;
  eventName: string;
}

export function ServiceTicketCard({ booking, vendorName, eventName }: ServiceTicketCardProps) {
  const [openCancelModal, setOpenCancelModal] = useState(false);

  const refund = calculateCustomerRefund(booking.finalPrice ?? booking.quotedPrice, 9);
  const isPaid = booking.status === "PAID" || booking.status === "COMPLETED";

  return (
    <>
      <Card
        className="border-l-4 border-l-sky-500"
        role="article"
        aria-label={`Booking for ${booking.serviceType} with ${vendorName}`}
      >
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm text-zinc-500">{booking.serviceType}</p>
              <p className="text-base font-semibold">{vendorName}</p>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>
          <VisuallyHidden>
            Booking status: {booking.status.replace("_", " ")}
          </VisuallyHidden>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">{formatCurrencyInr(booking.finalPrice ?? booking.quotedPrice)}</span>
            {booking.status === "PENDING" && <CountdownTimer expiresAt={booking.expiresAt} />}
          </div>

          <div className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700">
            {isPaid ? (
              <div className="flex items-center gap-2">
                <Phone className="size-3.5" />
                Contact unlocked: +91 98xxxxxx45
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <ShieldEllipsis className="size-3.5" />
                Contact hidden until status is PAID.
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {booking.status === "ACCEPTED" && (
              <PaymentButton 
                bookingId={booking.id}
                amount={booking.finalPrice ?? booking.quotedPrice}
              />
            )}
            <Link
              href={`/messages/${booking.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-300 bg-white/70 px-3 text-xs font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label={`Open chat for ${booking.serviceType} booking`}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Open Chat
            </Link>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setOpenCancelModal(true)}
              aria-label={`Cancel ${booking.serviceType} booking`}
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>

      <CancellationFrictionModal
        open={openCancelModal}
        serviceName={booking.serviceType}
        eventName={eventName}
        paidAmount={booking.finalPrice ?? booking.quotedPrice}
        refundAmount={refund.refundAmount}
        retainedAmount={refund.retainedAmount}
        onClose={() => setOpenCancelModal(false)}
        onConfirm={async () => {
          // Placeholder action hook in MVP scaffold.
          await Promise.resolve();
        }}
      />
    </>
  );
}
