"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { TrendingUp, DollarSign, Percent, Wallet } from "lucide-react";

interface RevenueMetrics {
  totalGMV: number;
  totalPlatformFees: number;
  totalPayouts: number;
  netRevenue: number;
}

interface RevenueCardsProps {
  metrics: RevenueMetrics;
}

export function RevenueCards({ metrics }: RevenueCardsProps) {
  const cards = [
    {
      title: "Total GMV",
      value: formatCurrency(metrics.totalGMV),
      subtitle: "Gross Merchandise Value",
      icon: TrendingUp,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Platform Fees",
      value: formatCurrency(metrics.totalPlatformFees),
      subtitle: "12% of GMV",
      icon: Percent,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Vendor Payouts",
      value: formatCurrency(metrics.totalPayouts),
      subtitle: "Net to vendors",
      icon: Wallet,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      title: "Net Revenue",
      value: formatCurrency(metrics.netRevenue),
      subtitle: "Platform earnings",
      icon: DollarSign,
      color: "text-amber-600",
      bgColor: "bg-amber-50",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <div className={`${card.bgColor} ${card.color} rounded-full p-2`}>
              <card.icon className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{card.value}</div>
            <p className="text-xs text-muted-foreground">{card.subtitle}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
