"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, CalendarDays, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import type { VendorWithAvailability } from "@/services/vendors";
import type { ServiceType } from "@/types/domain";
import { formatCurrencyInr } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { VisuallyHidden } from "./visually-hidden";

interface VendorCardProps {
  vendor: VendorWithAvailability;
  eventDate: string;
  onAddToCart: (item: {
    vendorId: string;
    vendorName: string;
    serviceType: ServiceType;
    requestedDate: string;
    quotedPrice: number;
  }) => void;
}

function availabilityColor(score: number) {
  if (score >= 70) return "bg-emerald-500";
  if (score >= 30) return "bg-amber-500";
  if (score > 0) return "bg-rose-500";
  return "bg-zinc-300";
}

function availabilityText(state: VendorWithAvailability["availabilityState"]) {
  if (state === "AVAILABLE") return "Available";
  if (state === "LIMITED") return "Limited Availability";
  if (state === "BUSY") return "Busy";
  if (state === "PENDING_REQUEST") return "Request Sent";
  return "Unavailable";
}

export function VendorCard({ vendor, eventDate, onAddToCart }: VendorCardProps) {
  const isBlocked = vendor.availabilityState === "BLOCKED" || vendor.isSuspended;
  const prefersReducedMotion = useReducedMotion();

  const cardContent = (
    <Card
      className={isBlocked ? "grayscale" : ""}
      role="article"
      aria-label={`${vendor.businessName} - ${vendor.businessType}`}
    >
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle as="h2">{vendor.businessName}</CardTitle>
            <CardDescription>{vendor.description}</CardDescription>
          </div>
          {vendor.isSuspended && (
            <Badge variant="danger">
              <VisuallyHidden>Status:</VisuallyHidden>
              Suspended
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm text-zinc-700">
        {/* Availability */}
        <div>
          <div className="flex items-center justify-between">
            <span className="font-medium">{availabilityText(vendor.availabilityState)}</span>
            <span aria-label={`Availability: ${vendor.availabilityScore}%`}>
              {vendor.availabilityScore}%
            </span>
          </div>
          <Progress
            value={vendor.availabilityScore}
            barClassName={availabilityColor(vendor.availabilityScore)}
            aria-label="Availability score"
            aria-valuenow={vendor.availabilityScore}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>

        {/* Service details */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg bg-zinc-100 p-2">
            <p className="text-zinc-500">Service</p>
            <p className="font-semibold">{vendor.businessType}</p>
          </div>
          <div className="rounded-lg bg-zinc-100 p-2">
            <p className="text-zinc-500">Price Range</p>
            <p className="font-semibold">
              {formatCurrencyInr(vendor.pricingMin)} - {formatCurrencyInr(vendor.pricingMax)}
            </p>
          </div>
        </div>

        {/* Warning for busy vendors */}
        {vendor.availabilityState === "BUSY" && (
          <p className="flex items-center gap-1 text-xs text-rose-700" role="alert">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            High demand. Confirm quickly to avoid expiry.
          </p>
        )}
      </CardContent>

      <CardFooter className="flex gap-2">
        <Button
          className="flex-1"
          disabled={isBlocked}
          onClick={() =>
            onAddToCart({
              vendorId: vendor.id,
              vendorName: vendor.businessName,
              serviceType: vendor.businessType,
              requestedDate: eventDate,
              quotedPrice: vendor.pricingMin,
            })
          }
          aria-label={`Add ${vendor.businessName} to event cart`}
        >
          <PlusCircle className="size-4" aria-hidden="true" />
          Add To Event Cart
        </Button>
        <Link
          href={`/explore/${vendor.id}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-300 bg-white/70 px-4 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          aria-label={`View details for ${vendor.businessName}`}
        >
          <CalendarDays className="size-4" aria-hidden="true" />
          Details
        </Link>
      </CardFooter>
    </Card>
  );

  if (prefersReducedMotion) {
    return cardContent;
  }

  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.01 }}
      transition={{ duration: 0.2 }}
    >
      {cardContent}
    </motion.div>
  );
}
