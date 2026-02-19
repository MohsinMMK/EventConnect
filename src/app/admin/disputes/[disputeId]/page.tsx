import { getDisputeById } from "@/services/admin";
import { getBookingById } from "@/services/bookings";
import { requireAdmin } from "@/lib/supabase/server";
import { DisputeResolutionForm } from "@/features/admin/dispute-resolution-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowLeft,
  User,
  Store,
  MessageSquare,
  AlertTriangle,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";

interface DisputeDetailPageProps {
  params: Promise<{
    disputeId: string;
  }>;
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

export default async function DisputeDetailPage({ params }: DisputeDetailPageProps) {
  // Verify admin access
  try {
    await requireAdmin();
  } catch {
    redirect("/unauthorized");
  }

  const { disputeId } = await params;
  const dispute = await getDisputeById(disputeId);

  if (!dispute) {
    notFound();
  }

  const booking = await getBookingById(dispute.bookingId);
  const bookingAmount = booking?.quotedPrice || 0;

  const status = statusConfig[dispute.status];
  const StatusIcon = status.icon;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href={"/admin/disputes" as any}>
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold tracking-tight">
            Dispute Review
          </h1>
          <p className="text-sm text-zinc-600">{dispute.id}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Column - Dispute Details */}
        <div className="space-y-6">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Status</CardTitle>
                <Badge variant={status.variant}>
                  <StatusIcon className="mr-1 h-3 w-3" />
                  {status.label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium">Opened:</span>{" "}
                  {new Date(dispute.createdAt).toLocaleString()}
                </p>
                {dispute.resolvedAt && (
                  <p>
                    <span className="font-medium">Resolved:</span>{" "}
                    {new Date(dispute.resolvedAt).toLocaleString()}
                  </p>
                )}
                {dispute.resolvedBy && (
                  <p>
                    <span className="font-medium">Resolved By:</span>{" "}
                    {dispute.resolvedBy}
                  </p>
                )}
                {dispute.resolution && (
                  <p>
                    <span className="font-medium">Resolution:</span>{" "}
                    {dispute.resolution.replace(/_/g, " ")}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Parties Card */}
          <Card>
            <CardHeader>
              <CardTitle>Parties Involved</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-blue-100 p-2">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium">Customer</p>
                    <p className="text-sm text-zinc-600">{dispute.customerName}</p>
                    <p className="text-xs text-zinc-500">ID: {dispute.customerId}</p>
                  </div>
                </div>

                <Separator />

                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-purple-100 p-2">
                    <Store className="h-4 w-4 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium">Vendor</p>
                    <p className="text-sm text-zinc-600">{dispute.vendorName}</p>
                    <p className="text-xs text-zinc-500">ID: {dispute.vendorId}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Booking Details Card */}
          <Card>
            <CardHeader>
              <CardTitle>Booking Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-medium">Booking ID:</span>{" "}
                  {dispute.bookingId}
                </p>
                <p>
                  <span className="font-medium">Event:</span> {dispute.eventName}
                </p>
                {booking && (
                  <>
                    <p>
                      <span className="font-medium">Amount:</span>{" "}
                      {formatCurrency(booking.quotedPrice)}
                    </p>
                    <p>
                      <span className="font-medium">Service Type:</span>{" "}
                      {booking.serviceType}
                    </p>
                    <p>
                      <span className="font-medium">Status:</span>{" "}
                      {booking.status}
                    </p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Complaint Details */}
          <Card>
            <CardHeader>
              <CardTitle>Complaint Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-zinc-500 mb-1">
                  Customer Complaint
                </h4>
                <p className="text-sm">{dispute.customerComplaint}</p>
              </div>

              {dispute.vendorResponse && (
                <div className="pt-4 border-t border-zinc-100">
                  <h4 className="text-sm font-medium text-zinc-500 mb-1">
                    Vendor Response
                  </h4>
                  <p className="text-sm">{dispute.vendorResponse}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Messages History */}
          {dispute.messages.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Communication History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {dispute.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${
                        message.senderType === "ADMIN"
                          ? "flex-row-reverse"
                          : ""
                      }`}
                    >
                      <div
                        className={`rounded-lg p-3 max-w-[80%] ${
                          message.senderType === "ADMIN"
                            ? "bg-blue-100 text-blue-900"
                            : message.senderType === "CUSTOMER"
                            ? "bg-zinc-100"
                            : "bg-purple-50"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-medium">
                            {message.senderName}
                          </span>
                          <Badge variant="muted" className="text-[10px]">
                            {message.senderType}
                          </Badge>
                        </div>
                        <p className="text-sm">{message.content}</p>
                        <p className="text-xs text-zinc-500 mt-1">
                          {new Date(message.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column - Resolution Form */}
        <div>
          {(dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW") && (
            <DisputeResolutionForm
              dispute={dispute}
              bookingAmount={bookingAmount}
            />
          )}

          {dispute.status === "RESOLVED" && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
                  <h3 className="mt-4 text-lg font-semibold">Dispute Resolved</h3>
                  <p className="mt-2 text-sm text-zinc-600">
                    This dispute has been resolved with the following outcome:
                  </p>
                  <Badge variant="success" className="mt-4">
                    {dispute.resolution?.replace(/_/g, " ")}
                  </Badge>
                  {dispute.refundAmount && (
                    <p className="mt-2 text-sm">
                      Refund Amount: {formatCurrency(dispute.refundAmount)}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {dispute.status === "CLOSED" && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <XCircle className="mx-auto h-12 w-12 text-zinc-400" />
                  <h3 className="mt-4 text-lg font-semibold">Dispute Closed</h3>
                  <p className="mt-2 text-sm text-zinc-600">
                    This dispute has been closed without resolution.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </section>
  );
}
