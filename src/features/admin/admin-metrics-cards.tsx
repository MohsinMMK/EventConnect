"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import type { AdminMetrics } from "@/services/admin-types";
import {
  Calendar,
  AlertTriangle,
  UserCheck,
  Users,
  Ban,
  IndianRupee,
} from "lucide-react";

interface AdminMetricsCardsProps {
  metrics: AdminMetrics;
}

export function AdminMetricsCards({ metrics }: AdminMetricsCardsProps) {
  const stats = [
    {
      label: "Total Bookings",
      value: metrics.totalBookings.toString(),
      subtext: `${metrics.activeBookings} active`,
      icon: Calendar,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      label: "Open Disputes",
      value: metrics.disputedBookings.toString(),
      subtext: "Requires attention",
      icon: AlertTriangle,
      color: "text-red-600",
      bgColor: "bg-red-50",
    },
    {
      label: "Pending Verifications",
      value: metrics.pendingVerifications.toString(),
      subtext: "Vendors awaiting approval",
      icon: UserCheck,
      color: "text-yellow-600",
      bgColor: "bg-yellow-50",
    },
    {
      label: "Outstanding Penalties",
      value: formatCurrency(metrics.totalOutstandingPenaltyAmount),
      subtext: `${metrics.outstandingPenalties} penalties`,
      icon: IndianRupee,
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
    {
      label: "Suspended Vendors",
      value: metrics.suspendedVendors.toString(),
      subtext: "Banned from platform",
      icon: Ban,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-zinc-600">
              {stat.label}
            </CardTitle>
            <div className={`rounded-full p-2 ${stat.bgColor}`}>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stat.value}</div>
            <p className="text-xs text-zinc-500">{stat.subtext}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
