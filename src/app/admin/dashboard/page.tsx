import { AdminMetricsCards } from "@/features/admin/admin-metrics-cards";
import { BookingsTable } from "@/features/admin/bookings-table";
import { RecentActivity } from "@/features/admin/recent-activity";
import { VendorsManagement } from "@/features/admin/vendors-management";
import { RevenueCards } from "@/features/admin/revenue-cards";
import { BookingTrendsChart } from "@/features/admin/booking-trends-chart";
import { ActivityLog } from "@/features/admin/activity-log";
import {
  getAdminMetrics,
  getBookingsWithDetails,
  getVendorsForAdmin,
} from "@/services/admin";
import { getAdminActions } from "@/services/admin-audit";
import { getRevenueMetrics } from "@/services/admin-metrics";
import { requireAdmin } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { redirect } from "next/navigation";

export default async function AdminDashboardPage() {
  // Verify admin access
  try {
    await requireAdmin();
  } catch {
    redirect("/unauthorized");
  }

  // Fetch all admin data
  const [metrics, bookings, actionsResult, vendors, revenue] = await Promise.all([
    getAdminMetrics(),
    getBookingsWithDetails(),
    getAdminActions({}, { page: 1, pageSize: 10 }),
    getVendorsForAdmin(),
    getRevenueMetrics(),
  ]);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
          Admin Dashboard
        </h1>
        <p className="text-sm text-zinc-600">
          Platform overview, dispute management, and vendor operations
        </p>
      </div>

      {/* Revenue Metrics */}
      <RevenueCards metrics={revenue} />

      {/* Booking Trends */}
      <BookingTrendsChart trends={revenue.bookingTrends} />

      {/* Original Metrics Cards */}
      <AdminMetricsCards metrics={metrics} />

      {/* Tabs for different sections */}
      <Tabs defaultValue="bookings" className="space-y-4">
        <TabsList>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
          <TabsTrigger value="activity">Activity Log</TabsTrigger>
        </TabsList>

        <TabsContent value="bookings" className="space-y-4">
          <BookingsTable bookings={bookings} />
        </TabsContent>

        <TabsContent value="vendors" className="space-y-4">
          <VendorsManagement vendors={vendors} />
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <ActivityLog
            actions={actionsResult.actions}
            total={actionsResult.totalCount}
            page={actionsResult.page}
            totalPages={actionsResult.totalPages}
            onFilterChange={() => {}}
            onPageChange={() => {}}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
