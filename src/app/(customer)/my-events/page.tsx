import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EventStackCard } from "@/components/shared/event-stack-card";
import { getVendorsByIds } from "@/services/vendors";
import { listBookingsForEvent } from "@/services/bookings";
import { listEventsByCustomer } from "@/services/events";
import { generatePageMetadata } from "@/lib/seo";
import { requireCustomer } from "@/lib/supabase/server";

export const metadata: Metadata = generatePageMetadata({
  title: "My Events",
  description:
    "Manage your events and bookings. View service tickets, track vendor responses, and monitor payment status.",
  path: "/my-events",
  noIndex: true, // Private page, don't index
});

export default async function MyEventsPage() {
  const user = await requireCustomer();
  if (!user) redirect("/login");

  const events = await listEventsByCustomer(user.id);

  return (
    <section className="space-y-4" aria-label="My events">
      <div>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
          My Bookings
        </h1>
        <p className="text-sm text-zinc-600">
          Event card stack with service tickets and independent booking timers.
        </p>
      </div>

      {/* Events list */}
      <div className="space-y-4" role="list" aria-label="Event list">
        {events.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
            <p className="text-zinc-600">No events yet.</p>
            <Link
              href="/explore"
              className="mt-2 inline-block text-sm text-sky-600 hover:underline"
            >
              Explore vendors to create your first event
            </Link>
          </div>
        ) : (
          await Promise.all(
            events.map(async (event) => {
              const bookings = await listBookingsForEvent(event.id);
              // Fetch only the vendors associated with these bookings
              const vendorIds = Array.from(new Set(bookings.map((b) => b.vendorId)));
              const vendors = await getVendorsByIds(vendorIds);
              
              return (
                <div key={event.id} role="listitem">
                  <EventStackCard
                    event={event}
                    bookings={bookings}
                    vendors={vendors}
                  />
                </div>
              );
            })
          )
        )}
      </div>
    </section>
  );
}
