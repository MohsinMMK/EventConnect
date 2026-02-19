import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getVendorByUserId } from "@/services/vendors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function VendorAvailabilityPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const vendor = await getVendorByUserId(user.id);

  if (!vendor) {
    return (
      <section className="space-y-4">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">Availability</h1>
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-8 text-center">
          <p className="text-zinc-600">Complete your vendor profile to manage availability.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">Availability</h1>

      <Card>
        <CardHeader>
          <CardTitle>{vendor.businessName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-zinc-700">
          <p>
            Monthly slots used: {vendor.usedMonthlySlots}/{vendor.totalMonthlySlots}
          </p>
          <div>
            <p className="font-medium">Blocked Dates</p>
            {vendor.blockedDates.length > 0 ? (
              <ul className="mt-1 list-disc pl-4 text-zinc-600">
                {vendor.blockedDates.map((date) => (
                  <li key={date}>{date}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-zinc-500">No blocked dates</p>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
