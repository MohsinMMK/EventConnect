import { notFound, redirect } from "next/navigation";
import { ServiceTicketCard } from "@/components/shared/service-ticket-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listBookingsForEvent } from "@/services/bookings";
import { getEventById } from "@/services/events";
import { getVendorsByIds } from "@/services/vendors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface EventDetailPageProps {
  params: Promise<{ eventId: string }>;
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { eventId } = await params;
  
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const event = await getEventById(eventId);

  if (!event) {
    notFound();
  }

  // Verify ownership
  if (event.customerId !== user.id) {
    redirect("/my-events");
  }

  const bookings = await listBookingsForEvent(event.id);
  
  // Get vendor details for these bookings
  const vendorIds = [...new Set(bookings.map((b) => b.vendorId))];
  const vendors = await getVendorsByIds(vendorIds);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{event.eventName}</CardTitle>
          <p className="text-sm text-zinc-600">
            {event.eventDate} | {event.eventCity}
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {bookings.map((booking) => {
              const vendor = vendors.find((item) => item.id === booking.vendorId);
              return (
                <ServiceTicketCard
                  key={booking.id}
                  booking={booking}
                  vendorName={vendor?.businessName ?? "Vendor"}
                  eventName={event.eventName}
                />
              );
            })}
          </div>

          {bookings.length === 0 && (
            <p className="text-center text-sm text-zinc-600">No bookings yet for this event.</p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
