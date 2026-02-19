"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminAction } from "@/services/admin-types";
import {
  Gavel,
  Ban,
  UserCheck,
  CircleDollarSign,
  AlertCircle,
} from "lucide-react";

interface RecentActivityProps {
  actions: AdminAction[];
}

const actionIcons: Record<string, typeof Gavel> = {
  DISPUTE_RESOLUTION: Gavel,
  VENDOR_SUSPENSION: Ban,
  VENDOR_UNSUSPENSION: UserCheck,
  PENALTY_WAIVER: CircleDollarSign,
  VENDOR_VERIFICATION: UserCheck,
  REFUND_PROCESSED: CircleDollarSign,
};

const actionColors: Record<string, string> = {
  DISPUTE_RESOLUTION: "bg-blue-100 text-blue-700",
  VENDOR_SUSPENSION: "bg-red-100 text-red-700",
  VENDOR_UNSUSPENSION: "bg-green-100 text-green-700",
  PENALTY_WAIVER: "bg-yellow-100 text-yellow-700",
  VENDOR_VERIFICATION: "bg-green-100 text-green-700",
  REFUND_PROCESSED: "bg-purple-100 text-purple-700",
};

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return `${Math.floor(diffInSeconds / 86400)}d ago`;
}

export function RecentActivity({ actions }: RecentActivityProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Recent Admin Activity</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {actions.length === 0 ? (
            <p className="text-center text-sm text-zinc-500">No recent activity</p>
          ) : (
            actions.slice(0, 10).map((action) => {
              const Icon = actionIcons[action.actionType] || AlertCircle;
              const colorClass = actionColors[action.actionType] || "bg-zinc-100 text-zinc-700";

              return (
                <div key={action.id} className="flex items-start gap-3">
                  <div className={`rounded-full p-2 ${colorClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">
                      {action.actionType.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {action.targetEntityType}: {action.targetEntityName}
                    </p>
                    <p className="mt-1 text-xs text-zinc-600 line-clamp-2">
                      &ldquo;{action.reason}&rdquo;
                    </p>
                  </div>
                  <span className="text-xs text-zinc-400 whitespace-nowrap">
                    {formatTimeAgo(action.createdAt)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
