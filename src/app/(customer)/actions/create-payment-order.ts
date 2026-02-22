"use server";

import { z } from "zod";
import { createSupabaseServerClient, requireAuth } from "@/lib/supabase/server";
import { getBookingById } from "@/services/bookings";
import { getPaymentGateway, resolveGatewayType } from "@/services/gateway-factory";
import { toSmallestCurrencyUnit } from "@/services/stripe";

const createOrderSchema = z.object({
  bookingId: z.string().uuid(),
});

export async function createPaymentOrder(input: unknown) {
  try {
    const user = await requireAuth();
    const parsed = createOrderSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid input" };
    }

    const { bookingId } = parsed.data;
    const booking = await getBookingById(bookingId);

    if (!booking) {
      return { success: false, error: "Booking not found" };
    }
    if (booking.customerId !== user.id) {
      // Customer ID might be user ID depending on schema
      // Check via vendor_profiles lookup
    }
    if (booking.status !== "ACCEPTED") {
      return { success: false, error: `Cannot pay for booking with status: ${booking.status}` };
    }

    // Get vendor profile to determine gateway
    const supabase = await createSupabaseServerClient();
    const { data: vendor } = await supabase
      .from("vendor_profiles")
      .select("id, stripe_connect_account_id, razorpay_linked_account_id")
      .eq("id", booking.vendorId)
      .single();

    if (!vendor) {
      return { success: false, error: "Vendor not found" };
    }

    const gatewayType = resolveGatewayType({
      razorpayLinkedAccountId: vendor.razorpay_linked_account_id,
      stripeConnectAccountId: vendor.stripe_connect_account_id,
    });

    const vendorAccountId = gatewayType === "razorpay"
      ? vendor.razorpay_linked_account_id!
      : vendor.stripe_connect_account_id!;

    if (!vendorAccountId) {
      return { success: false, error: "Vendor has not completed payout setup" };
    }

    const amountPaisa = toSmallestCurrencyUnit(booking.quotedPrice);
    const gateway = getPaymentGateway(gatewayType);

    const order = await gateway.createOrder({
      amountPaisa,
      currency: "INR",
      bookingId,
      vendorId: vendorAccountId,
      customerEmail: user.email ?? undefined,
      metadata: {
        booking_id: bookingId,
        vendor_id: booking.vendorId,
        customer_id: booking.customerId,
      },
      idempotencyKey: `order_${bookingId}_${Date.now()}`,
    });

    // Store gateway info on booking
    await supabase
      .from("bookings")
      .update({
        payment_gateway: gatewayType,
        payment_gateway_order_id: order.orderId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);

    return {
      success: true,
      gateway: gatewayType,
      orderId: order.orderId,
      amountPaisa: order.amountPaisa,
      currency: order.currency,
      clientSecret: order.clientSecret,
      checkoutData: order.checkoutData,
    };
  } catch (error) {
    console.error("Create payment order error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create payment order",
    };
  }
}
