"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface RevenueMetrics {
  totalGMV: number;
  totalPlatformFees: number;
  totalPayouts: number;
  netRevenue: number;
  monthlyRevenue: MonthlyRevenue[];
  bookingTrends: BookingTrend[];
}

interface MonthlyRevenue {
  month: string;
  gmv: number;
  fees: number;
  payouts: number;
}

interface BookingTrend {
  date: string;
  pending: number;
  accepted: number;
  paid: number;
  completed: number;
  cancelled: number;
}

export async function getRevenueMetrics(): Promise<RevenueMetrics> {
  const supabase = await createSupabaseServerClient();

  // Get all paid/completed bookings for revenue calc
  const { data: bookings } = await supabase
    .from("bookings")
    .select("quoted_price, final_price, platform_fee_amount, vendor_payout_amount, status, paid_at")
    .in("status", ["PAID", "COMPLETED"]);

  const bookingList = bookings ?? [];

  // Calculate totals
  const totalGMV = bookingList.reduce((sum, b) => sum + Number(b.quoted_price), 0);
  const totalPlatformFees = bookingList.reduce((sum, b) => sum + Number(b.platform_fee_amount ?? 0), 0);
  const totalPayouts = bookingList.reduce((sum, b) => sum + Number(b.vendor_payout_amount ?? 0), 0);

  // Calculate monthly revenue (last 12 months)
  const monthlyRevenue = calculateMonthlyRevenue(bookingList);

  // Calculate booking trends (last 30 days)
  const bookingTrends = calculateBookingTrends(bookingList);

  return {
    totalGMV,
    totalPlatformFees,
    totalPayouts,
    netRevenue: totalPlatformFees,
    monthlyRevenue,
    bookingTrends,
  };
}

function calculateMonthlyRevenue(bookings: any[]): MonthlyRevenue[] {
  const months = new Map<string, MonthlyRevenue>();
  
  // Initialize last 12 months
  for (let i = 0; i < 12; i++) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    const key = date.toISOString().slice(0, 7); // YYYY-MM
    months.set(key, { month: key, gmv: 0, fees: 0, payouts: 0 });
  }

  // Aggregate bookings
  bookings.forEach((booking) => {
    const month = booking.paid_at?.slice(0, 7);
    if (month && months.has(month)) {
      const current = months.get(month)!;
      current.gmv += Number(booking.quoted_price);
      current.fees += Number(booking.platform_fee_amount ?? 0);
      current.payouts += Number(booking.vendor_payout_amount ?? 0);
    }
  });

  return Array.from(months.values()).reverse();
}

function calculateBookingTrends(bookings: any[]): BookingTrend[] {
  const days = new Map<string, BookingTrend>();
  
  // Initialize last 30 days
  for (let i = 29; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10); // YYYY-MM-DD
    days.set(key, {
      date: key,
      pending: 0,
      accepted: 0,
      paid: 0,
      completed: 0,
      cancelled: 0,
    });
  }

  // Aggregate by status (using created_at for pending, paid_at for paid, etc.)
  // This is simplified - real implementation would track status changes
  
  return Array.from(days.values());
}
