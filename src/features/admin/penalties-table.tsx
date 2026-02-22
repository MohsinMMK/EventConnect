"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { Search, Ban, CheckCircle } from "lucide-react";

interface PenaltyWithDetails {
  id: string;
  vendorName: string;
  bookingDetails: string;
  amount: number;
  status: string;
  createdAt: string;
}

interface PenaltiesTableProps {
  penalties: PenaltyWithDetails[];
  onWaive: (id: string, reason: string) => Promise<void>;
}

const statusColors: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  WAIVED: "bg-green-100 text-green-800",
  PAID: "bg-blue-100 text-blue-800",
  OVERDUE: "bg-red-100 text-red-800",
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending",
  WAIVED: "Waived",
  PAID: "Paid",
  OVERDUE: "Overdue",
};

export function PenaltiesTable({ penalties, onWaive }: PenaltiesTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selectedPenalty, setSelectedPenalty] = useState<PenaltyWithDetails | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [isWaiving, setIsWaiving] = useState(false);
  const [showWaiveModal, setShowWaiveModal] = useState(false);

  // Filter penalties
  const filteredPenalties = penalties.filter((penalty) => {
    const matchesSearch =
      searchQuery === "" ||
      penalty.vendorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      penalty.bookingDetails.toLowerCase().includes(searchQuery.toLowerCase()) ||
      penalty.id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "" || penalty.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Get outstanding penalties count
  const outstandingCount = penalties.filter((p) => p.status === "PENDING" || p.status === "OVERDUE").length;

  const handleWaiveClick = (penalty: PenaltyWithDetails) => {
    setSelectedPenalty(penalty);
    setWaiveReason("");
    setShowWaiveModal(true);
  };

  const handleWaiveConfirm = async () => {
    if (!selectedPenalty || !waiveReason.trim()) return;

    setIsWaiving(true);
    try {
      await onWaive(selectedPenalty.id, waiveReason);
      setShowWaiveModal(false);
      setSelectedPenalty(null);
      setWaiveReason("");
    } catch (error) {
      console.error("Failed to waive penalty:", error);
    } finally {
      setIsWaiving(false);
    }
  };

  const handleCloseModal = () => {
    if (!isWaiving) {
      setShowWaiveModal(false);
      setSelectedPenalty(null);
      setWaiveReason("");
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Penalties</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {outstandingCount} outstanding penalty{outstandingCount !== 1 ? "ies" : "y"}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  placeholder="Search penalties..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="OVERDUE">Overdue</option>
                <option value="PAID">Paid</option>
                <option value="WAIVED">Waived</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200">
                  <th className="px-4 py-3 text-left font-medium">Penalty ID</th>
                  <th className="px-4 py-3 text-left font-medium">Vendor</th>
                  <th className="px-4 py-3 text-left font-medium">Booking Details</th>
                  <th className="px-4 py-3 text-left font-medium">Created</th>
                  <th className="px-4 py-3 text-center font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPenalties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                      No penalties found
                    </td>
                  </tr>
                ) : (
                  filteredPenalties.map((penalty) => (
                    <tr key={penalty.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                      <td className="px-4 py-3 font-mono text-xs">{penalty.id.slice(0, 8)}...</td>
                      <td className="px-4 py-3 font-medium">{penalty.vendorName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{penalty.bookingDetails}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDateTime(penalty.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          className={statusColors[penalty.status] || "bg-gray-100"}
                          variant="secondary"
                        >
                          {statusLabels[penalty.status] || penalty.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatCurrency(penalty.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {(penalty.status === "PENDING" || penalty.status === "OVERDUE") && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleWaiveClick(penalty)}
                            className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                          >
                            <Ban className="h-4 w-4 mr-1" />
                            Waive
                          </Button>
                        )}
                        {penalty.status === "WAIVED" && (
                          <span className="inline-flex items-center text-xs text-green-600">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Waived
                          </span>
                        )}
                        {penalty.status === "PAID" && (
                          <span className="inline-flex items-center text-xs text-blue-600">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Paid
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
            <span>
              Showing {filteredPenalties.length} of {penalties.length} penalties
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Waive Modal */}
      <Dialog open={showWaiveModal} onOpenChange={handleCloseModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Waive Penalty</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedPenalty && (
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium">{selectedPenalty.vendorName}</p>
                <p className="text-muted-foreground">{selectedPenalty.bookingDetails}</p>
                <p className="font-semibold mt-2">{formatCurrency(selectedPenalty.amount)}</p>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="reason" className="text-sm font-medium">
                Reason for waiving <span className="text-red-500">*</span>
              </label>
              <Textarea
                id="reason"
                placeholder="Enter the reason for waiving this penalty..."
                value={waiveReason}
                onChange={(e) => setWaiveReason(e.target.value)}
                rows={4}
                disabled={isWaiving}
              />
              <p className="text-xs text-muted-foreground">
                This action will be logged and cannot be undone.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseModal} disabled={isWaiving}>
              Cancel
            </Button>
            <Button
              onClick={handleWaiveConfirm}
              disabled={!waiveReason.trim() || isWaiving}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isWaiving ? "Waiving..." : "Waive Penalty"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
