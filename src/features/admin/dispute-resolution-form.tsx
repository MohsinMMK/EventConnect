"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import type { Dispute } from "@/services/admin-types";
import { formatCurrency } from "@/lib/utils";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";

interface DisputeResolutionFormProps {
  dispute: Dispute;
  bookingAmount: number;
}

type ResolutionType =
  | "CUSTOMER_WINS"
  | "VENDOR_WINS"
  | "SPLIT"
  | "REQUEST_MORE_INFO";

export function DisputeResolutionForm({ dispute, bookingAmount }: DisputeResolutionFormProps) {
  const [resolution, setResolution] = useState<ResolutionType | "">("");
  const [notes, setNotes] = useState("");
  const [customerRefundAmount, setCustomerRefundAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleResolve = async () => {
    if (!resolution || !notes || notes.trim().length < 10) {
      setResult({
        success: false,
        message: "Please select a resolution and provide detailed notes (min 10 characters)",
      });
      return;
    }

    if (resolution === "REQUEST_MORE_INFO") {
      setResult({ success: true, message: "Request for more information recorded" });
      return;
    }

    setIsSubmitting(true);
    setResult(null);

    try {
      let customerRefund = 0;
      let vendorPayout = bookingAmount;

      if (resolution === "CUSTOMER_WINS") {
        customerRefund = bookingAmount;
        vendorPayout = 0;
      } else if (resolution === "SPLIT") {
        customerRefund = parseFloat(customerRefundAmount) || 0;
        vendorPayout = bookingAmount - customerRefund;
      }

      // Import and call the resolveDispute action
      const { resolveDispute } = await import("@/app/(admin)/actions/resolve-dispute");
      const response = await resolveDispute({
        bookingId: dispute.bookingId,
        resolution: resolution as "CUSTOMER_WINS" | "VENDOR_WINS" | "SPLIT",
        customerRefundAmount: customerRefund,
        vendorPayoutAmount: vendorPayout,
        notes,
      });

      if (response.success) {
        setResult({ success: true, message: "Dispute resolved successfully" });
        // Reset form
        setResolution("");
        setNotes("");
        setCustomerRefundAmount("");
      } else {
        setResult({ success: false, message: response.error || "Failed to resolve dispute" });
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Resolve Dispute</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Resolution Type</label>
          <div className="grid gap-2">
            <label className="flex items-center gap-2 rounded-md border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="resolution"
                value="CUSTOMER_WINS"
                checked={resolution === "CUSTOMER_WINS"}
                onChange={(e) => setResolution(e.target.value as ResolutionType)}
                className="h-4 w-4"
              />
              <div>
                <p className="font-medium">Customer Wins - Full Refund</p>
                <p className="text-xs text-zinc-500">
                  Customer receives full refund of {formatCurrency(bookingAmount)}
                </p>
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-md border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="resolution"
                value="SPLIT"
                checked={resolution === "SPLIT"}
                onChange={(e) => setResolution(e.target.value as ResolutionType)}
                className="h-4 w-4"
              />
              <div className="flex-1">
                <p className="font-medium">Split Resolution</p>
                <p className="text-xs text-zinc-500">
                  Customer receives partial refund, vendor receives remainder
                </p>
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-md border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="resolution"
                value="VENDOR_WINS"
                checked={resolution === "VENDOR_WINS"}
                onChange={(e) => setResolution(e.target.value as ResolutionType)}
                className="h-4 w-4"
              />
              <div>
                <p className="font-medium">Vendor Wins - No Refund</p>
                <p className="text-xs text-zinc-500">Vendor receives full payment, no customer refund</p>
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-md border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
              <input
                type="radio"
                name="resolution"
                value="REQUEST_MORE_INFO"
                checked={resolution === "REQUEST_MORE_INFO"}
                onChange={(e) => setResolution(e.target.value as ResolutionType)}
                className="h-4 w-4"
              />
              <div>
                <p className="font-medium">Request More Information</p>
                <p className="text-xs text-zinc-500">Keep dispute open and request additional details</p>
              </div>
            </label>
          </div>
        </div>

        {resolution === "SPLIT" && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Customer Refund Amount (₹)</label>
            <Input
              type="number"
              placeholder="Enter amount"
              value={customerRefundAmount}
              onChange={(e) => setCustomerRefundAmount(e.target.value)}
              min={1}
              max={bookingAmount - 1}
            />
            <p className="text-xs text-zinc-500">
              Total booking amount: {formatCurrency(bookingAmount)}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">Resolution Notes</label>
          <Textarea
            placeholder="Provide detailed reasoning for this resolution decision..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
          />
          <p className="text-xs text-zinc-500">
            This will be logged in the audit trail and may be visible to both parties
          </p>
        </div>

        {result && (
          <div
            className={`flex items-center gap-2 rounded-md p-3 text-sm ${
              result.success ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
            }`}
          >
            {result.success ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {result.message}
          </div>
        )}

        <Button
          onClick={handleResolve}
          disabled={isSubmitting || !resolution || !notes || notes.trim().length < 10}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Submit Resolution"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
