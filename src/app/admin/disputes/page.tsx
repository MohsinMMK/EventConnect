import { DisputesList } from "@/features/admin/disputes-list";
import { getDisputes } from "@/services/admin";
import { requireAdmin } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, Shield } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AdminDisputesPage() {
  // Verify admin access
  try {
    await requireAdmin();
  } catch {
    redirect("/unauthorized");
  }

  const disputes = await getDisputes();

  const openDisputes = disputes.filter(
    (d) => d.status === "OPEN" || d.status === "UNDER_REVIEW"
  );
  const resolvedDisputes = disputes.filter(
    (d) => d.status === "RESOLVED" || d.status === "CLOSED"
  );

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight">
            Dispute Resolution Workbench
          </h1>
          <p className="text-sm text-zinc-600">
            Review and resolve disputes between customers and vendors
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={"/admin/dashboard" as any}>
            <Button variant="outline">Back to Dashboard</Button>
          </Link>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-full bg-red-100 p-3">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{openDisputes.length}</p>
              <p className="text-sm text-zinc-600">Open Disputes</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-full bg-yellow-100 p-3">
              <Shield className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{resolvedDisputes.length}</p>
              <p className="text-sm text-zinc-600">Resolved This Month</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 pt-6">
            <div className="rounded-full bg-blue-100 p-3">
              <Shield className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">
                {Math.round(
                  (resolvedDisputes.length /
                    Math.max(disputes.length, 1)) *
                    100
                )}
                %
              </p>
              <p className="text-sm text-zinc-600">Resolution Rate</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Guidelines Card */}
      <Card className="bg-zinc-50">
        <CardContent className="pt-6">
          <h3 className="font-semibold mb-2">Dispute Resolution Guidelines</h3>
          <ul className="text-sm text-zinc-600 space-y-1 list-disc list-inside">
            <li>Review all messages and evidence before making a decision</li>
            <li>Document your reasoning for audit purposes</li>
            <li>Consider vendor history and reliability score</li>
            <li>Full refunds require clear evidence of vendor fault</li>
            <li>Split resolutions are appropriate for shared fault scenarios</li>
          </ul>
        </CardContent>
      </Card>

      {/* Disputes List */}
      <DisputesList disputes={disputes} />
    </section>
  );
}
