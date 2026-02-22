"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  suspendVendor,
  unsuspendVendor,
} from "@/app/(admin)/actions/suspend-vendor";
import { verifyVendor } from "@/app/(admin)/actions/verify-vendor";
import type { VendorWithDetails } from "@/services/admin-types";
import { formatCurrency } from "@/lib/utils";
import {
  Search,
  Ban,
  UserCheck,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";

interface VendorsManagementProps {
  vendors: VendorWithDetails[];
}

export function VendorsManagement({ vendors }: VendorsManagementProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "SUSPENDED" | "UNVERIFIED">("ALL");
  const [actionVendor, setActionVendor] = useState<VendorWithDetails | null>(null);
  const [actionType, setActionType] = useState<"SUSPEND" | "UNSUSPEND" | "VERIFY" | null>(null);
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState<"TEMPORARY" | "PERMANENT">("TEMPORARY");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const filteredVendors = vendors.filter((vendor) => {
    const matchesSearch =
      vendor.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vendor.email.toLowerCase().includes(searchQuery.toLowerCase());

    if (filter === "SUSPENDED") return matchesSearch && vendor.isSuspended;
    if (filter === "UNVERIFIED") return matchesSearch && !vendor.isVerified;
    return matchesSearch;
  });

  const handleAction = async () => {
    if (!actionVendor || !actionType || !reason || reason.trim().length < 10) {
      return;
    }

    setIsSubmitting(true);
    setResult(null);

    try {
      let response;

      switch (actionType) {
        case "SUSPEND":
          response = await suspendVendor({
            vendorId: actionVendor.id,
            reason,
            duration,
          });
          break;
        case "UNSUSPEND":
          response = await unsuspendVendor(actionVendor.id, reason);
          break;
        case "VERIFY":
          response = await verifyVendor({
            vendorId: actionVendor.id,
            verified: true,
            reason,
          });
          break;
      }

      if (response.success) {
        setResult({ success: true, message: `Vendor ${actionType.toLowerCase()}ed successfully` });
        setTimeout(() => {
          setActionVendor(null);
          setActionType(null);
          setReason("");
          setResult(null);
        }, 2000);
      } else {
        setResult({ success: false, message: response.error || "Action failed" });
      }
    } catch (error) {
      setResult({
        success: false,
        message: error instanceof Error ? error.message : "An error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openActionModal = (vendor: VendorWithDetails, type: "SUSPEND" | "UNSUSPEND" | "VERIFY") => {
    setActionVendor(vendor);
    setActionType(type);
    setReason("");
    setResult(null);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">Vendor Management</CardTitle>
          <div className="flex gap-2">
            <Button
              variant={filter === "ALL" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("ALL")}
            >
              All
            </Button>
            <Button
              variant={filter === "SUSPENDED" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("SUSPENDED")}
            >
              Suspended
            </Button>
            <Button
              variant={filter === "UNVERIFIED" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("UNVERIFIED")}
            >
              Unverified
            </Button>
          </div>
        </div>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            placeholder="Search vendors..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {filteredVendors.length === 0 ? (
            <p className="text-center py-8 text-zinc-500">No vendors found</p>
          ) : (
            filteredVendors.map((vendor) => (
              <div
                key={vendor.id}
                className="rounded-lg border border-zinc-200 p-4 hover:border-zinc-300 transition-colors"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold">{vendor.businessName}</h3>
                      <Badge variant={vendor.isVerified ? "success" : "warning"}>
                        {vendor.isVerified ? "Verified" : "Unverified"}
                      </Badge>
                      {vendor.isSuspended && (
                        <Badge variant="danger">
                          <Ban className="mr-1 h-3 w-3" />
                          Suspended
                        </Badge>
                      )}
                    </div>

                    <div className="grid gap-1 text-sm text-zinc-600">
                      <p>
                        <span className="font-medium">Type:</span> {vendor.businessType}
                      </p>
                      <p>
                        <span className="font-medium">Pricing:</span>{" "}
                        {formatCurrency(vendor.pricingMin)} -{" "}
                        {formatCurrency(vendor.pricingMax)}
                      </p>
                      <p>
                        <span className="font-medium">Reliability:</span>{" "}
                        {vendor.reliabilityScore.toFixed(1)}/5.0
                      </p>
                      <p>
                        <span className="font-medium">Bookings:</span>{" "}
                        {vendor.pendingBookings} pending / {vendor.totalBookings} total
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!vendor.isVerified && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openActionModal(vendor, "VERIFY")}
                      >
                        <CheckCircle className="mr-1 h-4 w-4" />
                        Verify
                      </Button>
                    )}
                    {vendor.isSuspended ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openActionModal(vendor, "UNSUSPEND")}
                      >
                        <UserCheck className="mr-1 h-4 w-4" />
                        Unsuspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => openActionModal(vendor, "SUSPEND")}
                      >
                        <Ban className="mr-1 h-4 w-4" />
                        Suspend
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Action Modal */}
        {actionVendor && actionType && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
              <h3 className="text-lg font-semibold mb-4">
                {actionType === "SUSPEND" && "Suspend Vendor"}
                {actionType === "UNSUSPEND" && "Unsuspend Vendor"}
                {actionType === "VERIFY" && "Verify Vendor"}
              </h3>

              <p className="text-sm text-zinc-600 mb-4">
                {actionType === "SUSPEND" &&
                  `Suspending ${actionVendor.businessName} will prevent them from receiving new booking requests.`}
                {actionType === "UNSUSPEND" &&
                  `Unsuspending ${actionVendor.businessName} will restore their ability to receive booking requests.`}
                {actionType === "VERIFY" &&
                  `Verifying ${actionVendor.businessName} will mark them as a trusted vendor on the platform.`}
              </p>

              <div className="space-y-4">
                {actionType === "SUSPEND" && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Suspension Duration</label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value as "TEMPORARY" | "PERMANENT")}
                      className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="TEMPORARY">Temporary</option>
                      <option value="PERMANENT">Permanent</option>
                    </select>
                  </div>
                )}

                {actionType !== "UNSUSPEND" && (
                  <div>
                    <label className="text-sm font-medium">Reason</label>
                    <Textarea
                      placeholder={`Provide detailed reason for ${actionType.toLowerCase()}ing this vendor...`}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      rows={3}
                    />
                    <p className="text-xs text-zinc-500 mt-1">
                      Minimum 10 characters required
                    </p>
                  </div>
                )}

                {result && (
                  <div
                    className={`flex items-center gap-2 rounded-md p-3 text-sm ${
                      result.success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {result.success ? (
                      <CheckCircle className="h-4 w-4" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" />
                    )}
                    {result.message}
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setActionVendor(null);
                      setActionType(null);
                    }}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={handleAction}
                    disabled={isSubmitting || (actionType !== "UNSUSPEND" && (!reason || reason.trim().length < 10))}
                    variant={actionType === "SUSPEND" ? "destructive" : "default"}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      actionType
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
