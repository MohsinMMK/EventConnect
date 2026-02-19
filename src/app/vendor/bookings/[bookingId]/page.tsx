import { notFound, redirect } from "next/navigation";
import { BookingStatusBadge } from "@/components/shared/booking-status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getBookingById } from "@/services/bookings";
import { getVendorByUserId } from "@/services/vendors";
import { formatCurrencyInr } from "@/lib/utils";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { acceptBooking, rejectBooking } from "@/app/(vendor)/actions/respond-to-request";
import { cancelAcceptedBooking } from "@/app/(vendor)/actions/cancel-accepted";

interface VendorBookingDetailPageProps {
  params: Promise<{ bookingId: string }>;
}

export default async function VendorBookingDetailPage({ params }: VendorBookingDetailPageProps) {
  const { bookingId } = await params;
  
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const vendor = await getVendorByUserId(user.id);
  
  if (!vendor) {
    redirect("/vendor/dashboard");
  }

  const booking = await getBookingById(bookingId);

  if (!booking) {
    notFound();
  }

  // Verify the booking belongs to this vendor
  if (booking.vendorId !== vendor.id) {
    redirect("/vendor/dashboard");
  }

  return (
    <section className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Booking {booking.id}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-zinc-700">
          <div className="flex items-center justify-between">
            <p className="font-medium">{vendor.businessName}</p>
            <BookingStatusBadge status={booking.status} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-zinc-50 p-3">
              <p className="text-xs text-zinc-500">Service</p>
              <p className="font-semibold">{booking.serviceType}</p>
            </div>
            <div className="rounded-lg bg-zinc-50 p-3">
              <p className="text-xs text-zinc-500">Amount</p>
              <p className="font-semibold">{formatCurrencyInr(booking.finalPrice ?? booking.quotedPrice)}</p>
            </div>
          </div>
          {booking.status === "PENDING" && <CountdownTimer expiresAt={booking.expiresAt} />}
          <div className="flex gap-2">
            {booking.status === "PENDING" && (
              <>
                <form action={async () => {
                  "use server";
                  await acceptBooking(booking.id);
                }}>
                  <Button type="submit" variant="secondary">Accept</Button>
                </form>
                <form action={async () => {
                  "use server";
                  await rejectBooking(booking.id);
                }}>
                  <Button type="submit" variant="destructive">Reject</Button>
                </form>
              </>
            )}
            {booking.status === "ACCEPTED" && (
              <form action={async () => {
                "use server";
                await cancelAcceptedBooking({ bookingId: booking.id, reason: "Vendor cancelled" });
              }}>
                <Button type="submit" variant="destructive">Cancel Booking</Button>
              </form>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
