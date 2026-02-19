import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getVendorPayouts, getVendorPenalties } from "@/services/payments";
import { getVendorByUserId } from "@/services/vendors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatCurrencyInr } from "@/lib/utils";

export default async function VendorEarningsPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const vendor = await getVendorByUserId(user.id);

  if (!vendor) {
    return (
      <section className="space-y-4">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">Earnings & Penalties</h1>
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-8 text-center">
          <p className="text-zinc-600">Complete your vendor profile to view earnings.</p>
        </div>
      </section>
    );
  }

  const [payouts, penalties] = await Promise.all([
    getVendorPayouts(vendor.id),
    getVendorPenalties(vendor.id),
  ]);

  const totalEarnings = payouts.reduce((sum: number, p: { netPayout: number }) => sum + p.netPayout, 0);
  const totalPenalties = penalties
    .filter((p: { status: string }) => p.status === "OUTSTANDING" || p.status === "PARTIALLY_RECOVERED")
    .reduce((sum: number, p: { amount: number; amountRecovered: number }) => sum + p.amount - p.amountRecovered, 0);

  return (
    <section className="space-y-4">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">Earnings & Penalties</h1>

      {/* Summary Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Total Earnings</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-emerald-700">{formatCurrencyInr(totalEarnings)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Outstanding Penalties</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-rose-700">{formatCurrencyInr(totalPenalties)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Net Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{formatCurrencyInr(totalEarnings - totalPenalties)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Payouts List */}
      <h2 className="text-xl font-semibold mt-6">Recent Payouts</h2>
      {payouts.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {payouts.map((payout: { 
            id: string; 
            grossAmount: number; 
            platformFee: number; 
            penaltyDeduction: number; 
            netPayout: number; 
            status: string;
          }) => (
            <Card key={payout.id}>
              <CardHeader>
                <CardTitle className="text-base">Payout #{payout.id.slice(-8)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>Gross: {formatCurrencyInr(payout.grossAmount)}</p>
                <p>Platform fee: {formatCurrencyInr(payout.platformFee)}</p>
                <p className="text-rose-700">Penalty deduction: {formatCurrencyInr(payout.penaltyDeduction)}</p>
                <p className="font-semibold text-emerald-700">Net: {formatCurrencyInr(payout.netPayout)}</p>
                <p className="text-xs text-zinc-500 mt-2">Status: {payout.status}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-8 text-center">
          <p className="text-zinc-600">No payouts yet. Completed bookings will appear here.</p>
        </div>
      )}

      {/* Penalties List */}
      {penalties.length > 0 && (
        <>
          <h2 className="text-xl font-semibold mt-6">Penalties</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {penalties.map((penalty: {
              id: string;
              penaltyType: string;
              amount: number;
              amountRecovered: number;
              status: string;
              reason: string | null;
            }) => (
              <Card key={penalty.id}>
                <CardHeader>
                  <CardTitle className="text-base">{penalty.penaltyType} Penalty</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  <p>Amount: {formatCurrencyInr(penalty.amount)}</p>
                  <p>Recovered: {formatCurrencyInr(penalty.amountRecovered)}</p>
                  <p>Outstanding: {formatCurrencyInr(penalty.amount - penalty.amountRecovered)}</p>
                  <p className="text-xs text-zinc-500 mt-2">Status: {penalty.status}</p>
                  {penalty.reason && <p className="text-xs text-zinc-500">Reason: {penalty.reason}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
