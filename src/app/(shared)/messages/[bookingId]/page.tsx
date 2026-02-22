import { notFound, redirect } from "next/navigation";
import { getServerUserWithRole } from "@/lib/supabase/server";
import { getBookingById } from "@/services/bookings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ChatContainer } from "@/components/messaging/chat-container";

interface MessagesPageProps {
  params: Promise<{ bookingId: string }>;
}

/**
 * Get the other party's display name for the chat header
 */
async function getOtherPartyName(
  booking: { customerId: string; vendorId: string },
  currentUserId: string
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  
  // Determine if current user is customer or vendor
  const isCustomer = booking.customerId === currentUserId;
  
  if (isCustomer) {
    // Current user is customer, get vendor's business name
    const { data: vendorData } = await supabase
      .from("vendor_profiles")
      .select("business_name")
      .eq("user_id", booking.vendorId)
      .maybeSingle();
    
    return vendorData?.business_name || "Vendor";
  } else {
    // Current user is vendor, get customer's full name
    const { data: customerData } = await supabase
      .from("users")
      .select("full_name")
      .eq("id", booking.customerId)
      .maybeSingle();
    
    return customerData?.full_name || "Customer";
  }
}

/**
 * Messages Page - Real-time chat for booking communication
 * 
 * Features:
 * - Server-side authentication check
 * - Validates user is a participant in the booking
 * - Fetches other party's name for display
 * - Renders ChatContainer with real-time messaging
 */
export default async function MessagesPage({ params }: MessagesPageProps) {
  const { bookingId } = await params;

  // Check authentication
  const user = await getServerUserWithRole();
  
  if (!user) {
    redirect("/login");
  }

  // Fetch booking
  const booking = await getBookingById(bookingId);
  
  if (!booking) {
    notFound();
  }

  // Verify user is a participant (customer or vendor) in this booking
  const isParticipant = 
    booking.customerId === user.id || 
    booking.vendorId === user.id;
  
  if (!isParticipant) {
    // User is not authorized to view this chat
    redirect("/unauthorized");
  }

  // Get other party's name for the chat header
  const otherPartyName = await getOtherPartyName(booking, user.id);

  return (
    <section 
      className="mx-auto max-w-3xl px-4 py-6" 
      aria-label="Booking chat"
    >
      <ChatContainer
        bookingId={bookingId}
        currentUserId={user.id}
        otherPartyName={otherPartyName}
        className="min-h-[600px]"
      />
    </section>
  );
}
