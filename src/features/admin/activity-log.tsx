"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import type { AdminActionWithDetails, AdminActionType, AdminTargetType } from "@/services/admin-audit-types";

// Use AdminActionWithDetails as AdminAction for this component
type AdminAction = AdminActionWithDetails;

interface ActivityLogProps {
  actions: AdminAction[];
  total: number;
  page: number;
  totalPages: number;
  onFilterChange: (filters: {
    actionType?: AdminActionType;
    targetType?: AdminTargetType;
    searchQuery?: string;
  }) => void;
  onPageChange: (page: number) => void;
}

const actionTypeLabels: Record<string, string> = {
  VENDOR_SUSPEND: "Vendor Suspended",
  VENDOR_UNSUSPEND: "Vendor Unsuspended",
  VENDOR_VERIFY: "Vendor Verified",
  VENDOR_REJECT: "Vendor Rejected",
  PENALTY_WAIVE: "Penalty Waived",
  PENALTY_REINSTATE: "Penalty Reinstated",
  DISPUTE_RESOLVE: "Dispute Resolved",
  BOOKING_CANCEL: "Booking Cancelled",
  BOOKING_REFUND: "Booking Refunded",
};

const actionTypeColors: Record<string, string> = {
  VENDOR_SUSPEND: "bg-red-100 text-red-800",
  VENDOR_UNSUSPEND: "bg-green-100 text-green-800",
  VENDOR_VERIFY: "bg-blue-100 text-blue-800",
  VENDOR_REJECT: "bg-orange-100 text-orange-800",
  PENALTY_WAIVE: "bg-amber-100 text-amber-800",
  PENALTY_REINSTATE: "bg-yellow-100 text-yellow-800",
  DISPUTE_RESOLVE: "bg-purple-100 text-purple-800",
  BOOKING_CANCEL: "bg-gray-100 text-gray-800",
  BOOKING_REFUND: "bg-teal-100 text-teal-800",
};

export function ActivityLog({
  actions,
  total,
  page,
  totalPages,
  onFilterChange,
  onPageChange,
}: ActivityLogProps) {
  const [actionType, setActionType] = useState<string>("");
  const [targetType, setTargetType] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const handleFilter = () => {
    onFilterChange({
      actionType: actionType as AdminActionType || undefined,
      targetType: targetType as AdminTargetType || undefined,
      searchQuery: searchQuery || undefined,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admin Activity Log</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <select
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            className="h-10 w-[200px] rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All Actions</option>
            {Object.entries(actionTypeLabels).map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            className="h-10 w-[150px] rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">All Targets</option>
            <option value="VENDOR">Vendor</option>
            <option value="BOOKING">Booking</option>
            <option value="PENALTY">Penalty</option>
            <option value="DISPUTE">Dispute</option>
          </select>

          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-[250px]"
          />

          <Button onClick={handleFilter}>Filter</Button>
        </div>

        {/* Activity List */}
        <div className="space-y-2">
          {actions.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No activity found</p>
          ) : (
            actions.map((action) => (
              <div
                key={action.id}
                className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
              >
                <Badge
                  className={actionTypeColors[action.actionType] || "bg-gray-100"}
                  variant="secondary"
                >
                  {actionTypeLabels[action.actionType] || action.actionType}
                </Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-sm">{action.actionSummary}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDateTime(action.createdAt)} · {action.targetEntityType}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {actions.length} of {total} actions
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
