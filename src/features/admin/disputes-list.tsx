"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Dispute } from "@/services/admin-types";
import { AlertTriangle, Clock, CheckCircle, XCircle, Eye } from "lucide-react";
import Link from "next/link";

interface DisputesListProps {
  disputes: Dispute[];
}

const statusConfig = {
  OPEN: {
    label: "Open",
    variant: "danger" as const,
    icon: AlertTriangle,
  },
  UNDER_REVIEW: {
    label: "Under Review",
    variant: "warning" as const,
    icon: Clock,
  },
  RESOLVED: {
    label: "Resolved",
    variant: "success" as const,
    icon: CheckCircle,
  },
  CLOSED: {
    label: "Closed",
    variant: "muted" as const,
    icon: XCircle,
  },
};

export function DisputesList({ disputes }: DisputesListProps) {
  const [filter, setFilter] = useState<string>("");

  const filteredDisputes = filter
    ? disputes.filter((d) => (filter === "OPEN" ? d.status === "OPEN" || d.status === "UNDER_REVIEW" : d.status === filter))
    : disputes;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">Dispute Cases</CardTitle>
          <div className="flex gap-2">
            <Button
              variant={filter === "" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("")}
            >
              All
            </Button>
            <Button
              variant={filter === "OPEN" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("OPEN")}
            >
              Active
            </Button>
            <Button
              variant={filter === "RESOLVED" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("RESOLVED")}
            >
              Resolved
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {filteredDisputes.length === 0 ? (
            <p className="text-center py-8 text-zinc-500">No disputes found</p>
          ) : (
            filteredDisputes.map((dispute) => {
              const status = statusConfig[dispute.status];
              const StatusIcon = status.icon;

              return (
                <div
                  key={dispute.id}
                  className="rounded-lg border border-zinc-200 p-4 hover:border-zinc-300 transition-colors"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold">
                          {dispute.eventName}
                        </h3>
                        <Badge variant={status.variant}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {status.label}
                        </Badge>
                      </div>

                      <div className="grid gap-1 text-sm text-zinc-600">
                        <p>
                          <span className="font-medium">Customer:</span>{" "}
                          {dispute.customerName}
                        </p>
                        <p>
                          <span className="font-medium">Vendor:</span>{" "}
                          {dispute.vendorName}
                        </p>
                        <p>
                          <span className="font-medium">Complaint:</span>{" "}
                          {dispute.customerComplaint.length > 100
                            ? dispute.customerComplaint.slice(0, 100) + "..."
                            : dispute.customerComplaint}
                        </p>
                      </div>

                      {dispute.resolution && (
                        <div className="mt-3 rounded-md bg-zinc-50 p-2 text-sm">
                          <span className="font-medium">Resolution:</span>{" "}
                          {dispute.resolution.replace(/_/g, " ")}
                          {dispute.refundAmount && (
                            <span className="ml-2">
                              (Refund: ₹{dispute.refundAmount.toLocaleString()})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link href={`/admin/disputes/${dispute.id}`}>
                        <Button size="sm" variant="outline">
                          <Eye className="mr-1 h-4 w-4" />
                          Review
                        </Button>
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-4 text-xs text-zinc-500">
                    <span>Booking: {dispute.bookingId}</span>
                    <span>
                      Opened: {new Date(dispute.createdAt).toLocaleDateString()}
                    </span>
                    {dispute.messages.length > 0 && (
                      <span>{dispute.messages.length} messages</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
