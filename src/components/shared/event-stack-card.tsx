"use client";

import { motion } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { ServiceTicketCard } from "@/components/shared/service-ticket-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrencyInr } from "@/lib/utils";
import type { BookingEntity, EventEntity, VendorProfile } from "@/types/domain";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { VisuallyHidden } from "./visually-hidden";

interface EventStackCardProps {
  event: EventEntity;
  bookings: BookingEntity[];
  vendors: VendorProfile[];
}

export function EventStackCard({ event, bookings, vendors }: EventStackCardProps) {
  const [expanded, setExpanded] = useState(true);
  const prefersReducedMotion = useReducedMotion();

  const toggleExpanded = () => setExpanded((state) => !state);

  const cardContent = (
    <Card role="region" aria-label={`Event: ${event.eventName}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle as="h2">{event.eventName}</CardTitle>
            <Badge variant={event.status === "ACTIVE" ? "success" : "muted"}>
              {event.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-600">
            Event ID: {event.id} | Date: {event.eventDate}
          </p>
          <p className="mt-1 text-sm text-zinc-600">
            Total: {formatCurrencyInr(event.totalEstimatedCost)} | {bookings.length} Services
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            {event.eventAddress}, {event.eventCity}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse event details" : "Expand event details"}
        >
          {expanded ? (
            <ChevronUp className="size-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" aria-hidden="true" />
          )}
          <VisuallyHidden>{expanded ? "Collapse" : "Expand"}</VisuallyHidden>
        </Button>
      </CardHeader>

      {expanded && (
        <CardContent>
          <div
            className="grid gap-3 md:grid-cols-2"
            role="list"
            aria-label={`Bookings for ${event.eventName}`}
          >
            {bookings.map((booking) => {
              const vendor = vendors.find((item) => item.id === booking.vendorId);
              return (
                <div key={booking.id} role="listitem">
                  <ServiceTicketCard
                    booking={booking}
                    vendorName={vendor?.businessName ?? "Vendor"}
                    eventName={event.eventName}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      )}
    </Card>
  );

  if (prefersReducedMotion) {
    return cardContent;
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {cardContent}
    </motion.div>
  );
}
