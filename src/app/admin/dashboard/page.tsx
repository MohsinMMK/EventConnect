import { AdminMetricsCards } from "@/features/admin/admin-metrics-cards";
import { BookingsTable } from "@/features/admin/bookings-table";
import { RecentActivity } from "@/features/admin/recent-activity";
import { VendorsManagement } from "@/features/admin/vendors-management";
import {
  getAdminMetrics,
  getBookingsWithDetails,
  getAdminActions,
  getVendorsForAdmin,
} from "@/services/admin";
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
  const [metrics, bookings, actions, vendors] = await Promise.all([
    getAdminMetrics(),
    getBookingsWithDetails(),
    getAdminActions(),
    getVendorsForAdmin(),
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

      {/* Metrics Cards */}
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
          <RecentActivity actions={actions} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
