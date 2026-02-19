"use client";

import { Suspense, useEffect, useMemo, useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { EventCart } from "@/components/shared/event-cart";
import { VendorCard } from "@/components/shared/vendor-card";
import { Input } from "@/components/ui/input";
import { listVendors, type VendorWithAvailability } from "@/services/vendors";
import { useEventCartStore } from "@/store/event-cart-store";
import { useAnnounce } from "@/hooks/use-announce";

const defaultEventDate = "2026-03-15";

// Loading skeleton for vendor cards
function VendorCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="h-6 w-3/4 rounded bg-zinc-200" />
      <div className="mt-2 h-4 w-full rounded bg-zinc-200" />
      <div className="mt-4 space-y-3">
        <div className="h-4 w-1/2 rounded bg-zinc-200" />
        <div className="h-2 w-full rounded bg-zinc-200" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-12 rounded bg-zinc-200" />
          <div className="h-12 rounded bg-zinc-200" />
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [search, setSearch] = useState("");
  const [vendors, setVendors] = useState<VendorWithAvailability[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, startTransition] = useTransition();
  const announce = useAnnounce();

  const addItem = useEventCartStore((state) => state.addItem);
  const cartItems = useEventCartStore((state) => state.items);

  // Fetch vendors
  useEffect(() => {
    setIsLoading(true);
    listVendors(eventDate)
      .then((data) => {
        setVendors(data);
        setIsLoading(false);
        announce(`Found ${data.length} vendors for ${eventDate}`, "polite");
      })
      .catch(() => {
        setIsLoading(false);
        announce("Error loading vendors", "assertive");
      });
  }, [eventDate, announce]);

  // Filter vendors based on search
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return vendors;
    }

    return vendors.filter((vendor) => {
      return (
        vendor.businessName.toLowerCase().includes(query) ||
        vendor.businessType.toLowerCase().includes(query) ||
        vendor.serviceAreas.some((area) => area.toLowerCase().includes(query))
      );
    });
  }, [search, vendors]);

  // Announce filter results
  useEffect(() => {
    if (search && !isLoading) {
      const timeout = setTimeout(() => {
        announce(`${filtered.length} vendors match your search`, "polite");
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [search, filtered.length, isLoading, announce]);

  return (
    <section className="space-y-5 pb-20" aria-label="Explore vendors">
      {/* Header */}
      <div className="rounded-2xl border border-zinc-200 bg-white/80 p-5">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
          Explore Vendors
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Add multiple services to your Event Cart. Each request receives an independent 12-hour response window.
        </p>

        {/* Search and filter controls */}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <label htmlFor="vendor-search" className="sr-only">
              Search vendors
            </label>
            <Input
              id="vendor-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by vendor, service type, or city"
              aria-label="Search vendors by name, service type, or city"
            />
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3">
            <SlidersHorizontal className="size-4 text-zinc-500" aria-hidden="true" />
            <label htmlFor="event-date" className="sr-only">
              Event date
            </label>
            <input
              id="event-date"
              type="date"
              className="h-10 w-full bg-transparent text-sm outline-none"
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              aria-label="Select event date"
            />
          </div>
        </div>
      </div>

      {/* Results count for screen readers */}
      <div className="sr-only" role="status" aria-live="polite">
        {isLoading
          ? "Loading vendors..."
          : `Showing ${filtered.length} of ${vendors.length} vendors`}
      </div>

      {/* Vendor grid */}
      <div
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        role="list"
        aria-label="Vendor listings"
      >
        {isLoading ? (
          // Loading skeletons
          <>
            <VendorCardSkeleton />
            <VendorCardSkeleton />
            <VendorCardSkeleton />
            <VendorCardSkeleton />
          </>
        ) : filtered.length === 0 ? (
          // Empty state
          <div className="col-span-full rounded-2xl border border-zinc-200 bg-white p-8 text-center">
            <p className="text-zinc-600">No vendors found matching your search.</p>
            <button
              onClick={() => setSearch("")}
              className="mt-2 text-sm text-sky-600 hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          // Vendor cards
          filtered.map((vendor) => (
            <div key={vendor.id} role="listitem">
              <VendorCard
                vendor={vendor}
                eventDate={eventDate}
                onAddToCart={(item) => {
                  addItem({
                    id: `${item.vendorId}-${eventDate}`,
                    ...item,
                  });
                  toast.success(`${item.vendorName} added to cart`);
                  announce(`${item.vendorName} added to event cart`, "polite");
                }}
              />
            </div>
          ))
        )}
      </div>

      {/* Event Cart */}
      <EventCart
        onSubmitRequest={async () => {
          startTransition(() => {
            toast.success(`Submitted ${cartItems.length} booking request(s). Vendors have 12 hours to respond.`);
            announce(`Submitted ${cartItems.length} booking requests`, "polite");
          });
        }}
      />

      {isSubmitting && (
        <p className="text-sm text-zinc-500" role="status" aria-live="polite">
          Submitting requests...
        </p>
      )}
    </section>
  );
}
