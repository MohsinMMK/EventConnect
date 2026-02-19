"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookingStatusBadge } from "@/components/shared/booking-status-badge";
import { formatCurrency } from "@/lib/utils";
import type { BookingWithDetails } from "@/services/admin-types";
import { BOOKING_STATUSES } from "@/lib/constants";
import { Search, Download, ChevronDown, ChevronUp } from "lucide-react";

interface BookingsTableProps {
  bookings: BookingWithDetails[];
}

type SortField = "eventDate" | "quotedPrice" | "status" | "requestSentAt";
type SortDirection = "asc" | "desc";

// Sort indicator component defined outside to follow React best practices
function SortIndicator({
  field,
  sortField,
  sortDirection,
}: {
  field: SortField;
  sortField: SortField;
  sortDirection: SortDirection;
}) {
  if (sortField !== field) return <ChevronDown className="h-4 w-4 opacity-30" />;
  return sortDirection === "asc" ? (
    <ChevronUp className="h-4 w-4" />
  ) : (
    <ChevronDown className="h-4 w-4" />
  );
}

export function BookingsTable({ bookings }: BookingsTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sortField, setSortField] = useState<SortField>("requestSentAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const filteredAndSortedBookings = useMemo(() => {
    let result = [...bookings];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.id.toLowerCase().includes(query) ||
          b.customerName.toLowerCase().includes(query) ||
          b.vendorName.toLowerCase().includes(query) ||
          b.eventName.toLowerCase().includes(query)
      );
    }

    // Apply status filter
    if (statusFilter) {
      result = result.filter((b) => b.status === statusFilter);
    }

    // Apply sorting
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "eventDate":
          comparison = new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
          break;
        case "quotedPrice":
          comparison = a.quotedPrice - b.quotedPrice;
          break;
        case "status":
          comparison = a.status.localeCompare(b.status);
          break;
        case "requestSentAt":
          comparison = new Date(a.requestSentAt).getTime() - new Date(b.requestSentAt).getTime();
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  }, [bookings, searchQuery, statusFilter, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const exportToCSV = () => {
    const headers = [
      "Booking ID",
      "Event Name",
      "Event Date",
      "Customer",
      "Vendor",
      "Service Type",
      "Status",
      "Quoted Price",
    ];

    const rows = filteredAndSortedBookings.map((b) => [
      b.id,
      b.eventName,
      b.eventDate,
      b.customerName,
      b.vendorName,
      b.serviceType,
      b.status,
      b.quotedPrice,
    ]);

    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bookings-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">All Bookings</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="Search bookings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              {BOOKING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <Button variant="outline" onClick={exportToCSV}>
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200">
                <th className="px-4 py-3 text-left font-medium">Booking ID</th>
                <th
                  className="cursor-pointer px-4 py-3 text-left font-medium"
                  onClick={() => handleSort("eventDate")}
                >
                  <div className="flex items-center gap-1">
                    Event Date
                    <SortIndicator field="eventDate" sortField={sortField} sortDirection={sortDirection} />
                  </div>
                </th>
                <th className="px-4 py-3 text-left font-medium">Customer</th>
                <th className="px-4 py-3 text-left font-medium">Vendor</th>
                <th className="px-4 py-3 text-left font-medium">Service</th>
                <th
                  className="cursor-pointer px-4 py-3 text-left font-medium"
                  onClick={() => handleSort("status")}
                >
                  <div className="flex items-center gap-1">
                    Status
                    <SortIndicator field="status" sortField={sortField} sortDirection={sortDirection} />
                  </div>
                </th>
                <th
                  className="cursor-pointer px-4 py-3 text-right font-medium"
                  onClick={() => handleSort("quotedPrice")}
                >
                  <div className="flex items-center justify-end gap-1">
                    Amount
                    <SortIndicator field="quotedPrice" sortField={sortField} sortDirection={sortDirection} />
                  </div>
                </th>
                <th className="px-4 py-3 text-center font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedBookings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                    No bookings found
                  </td>
                </tr>
              ) : (
                filteredAndSortedBookings.map((booking) => (
                  <tr key={booking.id} className="border-b border-zinc-100 hover:bg-zinc-50">
                    <td className="px-4 py-3 font-mono text-xs">{booking.id}</td>
                    <td className="px-4 py-3">{booking.eventDate}</td>
                    <td className="px-4 py-3">{booking.customerName}</td>
                    <td className="px-4 py-3">{booking.vendorName}</td>
                    <td className="px-4 py-3">{booking.serviceType}</td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={booking.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {formatCurrency(booking.quotedPrice)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-zinc-400">View</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm text-zinc-500">
          <span>
            Showing {filteredAndSortedBookings.length} of {bookings.length} bookings
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
