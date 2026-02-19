import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookingStatusBadge } from "@/components/shared/booking-status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { BookingActionButtons } from "@/components/vendor/booking-action-buttons";
import { listBookingsForVendor } from "@/services/bookings";
import { formatCurrencyInr } from "@/lib/utils";
import { generatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = generatePageMetadata({
  title: "Vendor Dashboard",
  description: "Manage your bookings and respond to customer requests. Track your earnings and availability.",
  path: "/vendor/dashboard",
  noIndex: true, // Private page, don't index
});

import { redirect } from "next/navigation";
import { getServerUser } from "@/lib/supabase/server";
import { getVendorByUserId } from "@/services/vendors";

export default async function VendorDashboardPage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login");
  }

  const vendor = await getVendorByUserId(user.id);
  if (!vendor) {
    redirect("/vendor/onboarding");
  }

  const bookings = await listBookingsForVendor(vendor.id);

  // Separate pending and other bookings
  const pendingBookings = bookings.filter((b) => b.status === "PENDING");
  const otherBookings = bookings.filter((b) => b.status !== "PENDING");

  return (
    <section className="space-y-4" aria-label="Vendor dashboard">
      <div>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
          Vendor Dashboard
        </h1>
        <p className="text-sm text-zinc-600">
          Respond quickly to protect reliability score and ranking.
        </p>
      </div>

      {/* Quick stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500">Pending Requests</p>
            <p className="text-2xl font-bold">{pendingBookings.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500">Active Bookings</p>
            <p className="text-2xl font-bold">
              {bookings.filter((b) => ["ACCEPTED", "PAID"].includes(b.status)).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500">Total Bookings</p>
            <p className="text-2xl font-bold">{bookings.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending bookings section */}
      {pendingBookings.length > 0 && (
        <div>
          <h2 className="mb-3 font-semibold text-zinc-900">
            Pending Requests ({pendingBookings.length})
          </h2>
          <div className="grid gap-3" role="list" aria-label="Pending bookings">
            {pendingBookings.map((booking) => (
              <div key={booking.id} role="listitem">
                <Card className="border-amber-200 bg-amber-50/50">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle as="h3" className="text-base">
                      {booking.id}
                    </CardTitle>
                    <BookingStatusBadge status={booking.status} />
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>Service: {booking.serviceType}</p>
                    <p>Quote: {formatCurrencyInr(booking.finalPrice ?? booking.quotedPrice)}</p>
                    <CountdownTimer expiresAt={booking.expiresAt} />
                    <div className="flex gap-2 pt-2">
                      <BookingActionButtons bookingId={booking.id} />
                      <Link
                        href={`/vendor/bookings/${booking.id}`}
                        className="inline-flex h-8 items-center rounded-xl border border-zinc-300 bg-white/70 px-3 text-xs font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        aria-label={`View details for booking ${booking.id}`}
                      >
                        Open
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All bookings section */}
      <div>
        <h2 className="mb-3 font-semibold text-zinc-900">All Bookings</h2>
        <div className="grid gap-3" role="list" aria-label="All bookings">
          {otherBookings.length === 0 && pendingBookings.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
              <p className="text-zinc-600">No bookings yet.</p>
            </div>
          ) : (
            otherBookings.map((booking) => (
              <div key={booking.id} role="listitem">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle as="h3" className="text-base">
                      {booking.id}
                    </CardTitle>
                    <BookingStatusBadge status={booking.status} />
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p>Service: {booking.serviceType}</p>
                    <p>Quote: {formatCurrencyInr(booking.finalPrice ?? booking.quotedPrice)}</p>
                    <Link
                      href={`/vendor/bookings/${booking.id}`}
                      className="inline-flex h-8 items-center rounded-xl border border-zinc-300 bg-white/70 px-3 text-xs font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      aria-label={`View details for booking ${booking.id}`}
                    >
                      View Details
                    </Link>
                  </CardContent>
                </Card>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
