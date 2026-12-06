"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, BarChart3, Download, Printer, Search } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDate, formatINR, isWithinDateRange } from "@/lib/utils";

type ReportCategory =
  | "owner_registrations"
  | "garage_registrations"
  | "vehicle_registrations"
  | "complaint_activity"
  | "complaint_resolution"
  | "repair_bookings"
  | "completed_repairs"
  | "subscription_activity"
  | "verified_revenue"
  | "garage_performance"
  | "ai_diagnostics";

const REPORT_OPTIONS: Array<{ id: ReportCategory; label: string }> = [
  { id: "owner_registrations", label: "Vehicle Owner Registrations" },
  { id: "garage_registrations", label: "Garage Registrations" },
  { id: "vehicle_registrations", label: "Vehicle Registrations" },
  { id: "complaint_activity", label: "Complaint Activity" },
  { id: "complaint_resolution", label: "Complaint Resolution" },
  { id: "repair_bookings", label: "Repair Bookings" },
  { id: "completed_repairs", label: "Completed Repairs" },
  { id: "subscription_activity", label: "Subscription Activity" },
  { id: "verified_revenue", label: "Verified Payment Revenue" },
  { id: "garage_performance", label: "Garage Performance" },
  { id: "ai_diagnostics", label: "AI Diagnostic Usage" },
];

export default function ReportsPage() {
  const { toast } = useToast();

  const [category, setCategory] = useState<ReportCategory>("complaint_activity");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: ({ signal }) => adminApi.getUsers(signal),
  });

  const vehiclesQuery = useQuery({
    queryKey: ["admin", "vehicles"],
    queryFn: ({ signal }) => adminApi.getVehicles(signal),
  });

  const reportData = useMemo(() => {
    const overview = overviewQuery.data;
    const users = usersQuery.data?.users ?? [];
    const vehicles = vehiclesQuery.data?.vehicles ?? [];

    let headers: string[] = [];
    let rows: Array<{ sortVal: string | number; cells: Array<string | number> }> = [];

    if (category === "owner_registrations") {
      headers = ["Owner ID", "Name", "Email", "Phone", "Plan", "Registered"];
      rows = users
        .filter(
          (u) =>
            u.role === "owner" &&
            isWithinDateRange(u.registeredAt, fromDate, toDate)
        )
        .map((u) => ({
          sortVal: u.registeredAt || "",
          cells: [
            u._id,
            u.name,
            u.email || "—",
            u.phone || "—",
            u.subscriptionPlan,
            formatDate(u.registeredAt),
          ],
        }));
    } else if (category === "garage_registrations") {
      headers = ["Garage ID", "Name", "City", "Verified", "Rating", "Registered"];
      rows = (overview?.workshops ?? [])
        .filter((w) => isWithinDateRange(w.created_at, fromDate, toDate))
        .map((w) => ({
          sortVal: w.created_at || "",
          cells: [
            w._id,
            w.name,
            w.city || w.address,
            w.is_verified ? "Verified" : "Pending",
            Number(w.rating || 5).toFixed(1),
            formatDate(w.created_at),
          ],
        }));
    } else if (category === "vehicle_registrations") {
      headers = ["Vehicle ID", "Plate", "Make & Model", "Fuel", "Year", "Registered"];
      rows = vehicles
        .filter((v) => isWithinDateRange(v.created_at, fromDate, toDate))
        .map((v) => ({
          sortVal: v.created_at || "",
          cells: [
            v._id,
            v.license_plate,
            `${v.make} ${v.model}`,
            v.fuel_type,
            v.year || "—",
            formatDate(v.created_at),
          ],
        }));
    } else if (category === "complaint_activity") {
      headers = ["ID", "Title", "Category", "Priority", "Status", "Submitted"];
      rows = (overview?.complaints ?? [])
        .filter((c) => isWithinDateRange(c.created_at, fromDate, toDate))
        .map((c) => ({
          sortVal: c.created_at || "",
          cells: [
            c._id,
            c.title,
            c.category || "General",
            c.priority,
            c.status,
            formatDate(c.created_at),
          ],
        }));
    } else if (category === "complaint_resolution") {
      headers = ["ID", "Title", "Status", "Garage", "Updated"];
      rows = (overview?.complaints ?? [])
        .filter(
          (c) =>
            (c.status === "Completed" || c.status === "Delivered") &&
            isWithinDateRange(c.updated_at || c.created_at, fromDate, toDate)
        )
        .map((c) => ({
          sortVal: c.updated_at || c.created_at || "",
          cells: [
            c._id,
            c.title,
            c.status,
            typeof c.workshop_id === "object" ? c.workshop_id?.name || "—" : "—",
            formatDate(c.updated_at || c.created_at),
          ],
        }));
    } else if (category === "repair_bookings") {
      headers = ["Booking ID", "Customer", "Vehicle", "Garage", "Status", "Date"];
      rows = (overview?.bookings ?? [])
        .filter((b) =>
          isWithinDateRange(b.createdAt || b.bookingDate, fromDate, toDate)
        )
        .map((b) => ({
          sortVal: b.createdAt || b.preferredDate,
          cells: [
            b.bookingId,
            b.ownerName,
            b.vehicleName,
            b.workshopName,
            b.status,
            b.preferredDate,
          ],
        }));
    } else if (category === "completed_repairs") {
      headers = ["Booking ID", "Garage", "Vehicle", "Final Cost", "Payment", "Date"];
      rows = (overview?.bookings ?? [])
        .filter(
          (b) =>
            b.status === "Completed" &&
            isWithinDateRange(b.updatedAt || b.createdAt, fromDate, toDate)
        )
        .map((b) => ({
          sortVal: b.updatedAt || b.createdAt || "",
          cells: [
            b.bookingId,
            b.workshopName,
            b.vehicleName,
            b.finalCost !== undefined
              ? formatINR(b.finalCost)
              : b.estimatedCost !== undefined
                ? formatINR(b.estimatedCost)
                : "—",
            b.paymentStatus || "UNPAID",
            formatDate(b.updatedAt || b.createdAt),
          ],
        }));
    } else if (category === "subscription_activity") {
      headers = ["Subscriber", "Role", "Plan", "Amount", "Status", "Start Date"];
      rows = (overview?.subscriptions ?? [])
        .filter((s) =>
          isWithinDateRange(s.createdAt || s.startDate, fromDate, toDate)
        )
        .map((s) => ({
          sortVal: s.startDate,
          cells: [
            s.user?.name || s.userId,
            s.userRole,
            s.planName,
            formatINR(s.amount),
            s.subscriptionStatus,
            formatDate(s.startDate),
          ],
        }));
    } else if (category === "verified_revenue") {
      headers = ["Reference", "Razorpay ID", "Purpose", "Amount", "Method", "Approved At"];
      rows = (overview?.payments ?? [])
        .filter(
          (p) =>
            p.finalStatus === "APPROVED" &&
            isWithinDateRange(p.reviewedAt || p.createdAt, fromDate, toDate)
        )
        .map((p) => ({
          sortVal: p.amount,
          cells: [
            p.internalPaymentReference,
            p.razorpayPaymentId || "—",
            p.purpose,
            formatINR(p.amount),
            p.paymentMethod || "razorpay",
            formatDate(p.reviewedAt || p.createdAt),
          ],
        }));
    } else if (category === "garage_performance") {
      headers = ["Garage", "Verified", "Rating", "Total Bookings", "Completed", "Capacity"];
      const bookingCounts = new Map<string, { total: number; completed: number }>();
      for (const b of overview?.bookings ?? []) {
        if (!isWithinDateRange(b.createdAt, fromDate, toDate)) continue;
        const cur = bookingCounts.get(b.workshopId) || { total: 0, completed: 0 };
        cur.total += 1;
        if (b.status === "Completed") cur.completed += 1;
        bookingCounts.set(b.workshopId, cur);
      }
      rows = (overview?.workshops ?? []).map((w) => {
        const stats = bookingCounts.get(w._id) || { total: 0, completed: 0 };
        return {
          sortVal: stats.total,
          cells: [
            w.name,
            w.is_verified ? "Yes" : "No",
            Number(w.rating || 5).toFixed(1),
            stats.total,
            stats.completed,
            w.capacity,
          ],
        };
      });
    } else if (category === "ai_diagnostics") {
      headers = ["Complaint ID", "Category", "Severity", "Suggested Faults", "Date"];
      rows = (overview?.complaints ?? [])
        .filter(
          (c) =>
            Boolean(c.ai_diagnostics) &&
            isWithinDateRange(c.created_at, fromDate, toDate)
        )
        .map((c) => ({
          sortVal: c.created_at || "",
          cells: [
            c._id,
            c.ai_diagnostics?.category || "General",
            c.ai_diagnostics?.severity || "Medium",
            (c.ai_diagnostics?.detected_faults || []).join("; ") || "—",
            formatDate(c.created_at),
          ],
        }));
    }

    const q = search.trim().toLowerCase();
    const searched = q
      ? rows.filter((r) =>
          r.cells.some((cell) => String(cell).toLowerCase().includes(q))
        )
      : rows;

    searched.sort((a, b) => {
      const cmp =
        typeof a.sortVal === "number" && typeof b.sortVal === "number"
          ? a.sortVal - b.sortVal
          : String(a.sortVal).localeCompare(String(b.sortVal));
      return sortAsc ? cmp : -cmp;
    });

    return { headers, rows: searched };
  }, [
    category,
    fromDate,
    toDate,
    search,
    sortAsc,
    overviewQuery.data,
    usersQuery.data,
    vehiclesQuery.data,
  ]);

  const handleExportCsv = () => {
    downloadCsv(
      `fixora-report-${category}-${new Date().toISOString().slice(0, 10)}.csv`,
      reportData.headers,
      reportData.rows.map((r) => r.cells)
    );
    toast({
      title: "Report CSV downloaded",
      description: `Exported ${reportData.rows.length} row(s).`,
      variant: "success",
    });
  };

  if (overviewQuery.isError) {
    return (
      <ErrorState
        description={
          overviewQuery.error instanceof Error
            ? overviewQuery.error.message
            : "Failed to build reports."
        }
        onRetry={() => overviewQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Generate backend-verified CSV and printable PDF reports across all FIXORA operations.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExportCsv}
            disabled={reportData.rows.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      <Card className="no-print p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
            className="md:col-span-2"
          >
            {REPORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </Select>

          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
          />
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
          />

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter rows..."
                className="pl-9"
              />
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setSortAsc((p) => !p)}
              title="Toggle sort order"
            >
              <ArrowUpDown className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {overviewQuery.isLoading ? (
        <TableSkeleton />
      ) : reportData.rows.length === 0 ? (
        <EmptyState
          title="No Report Records Found"
          description="No real backend records matched this report category and date range."
          icon={<BarChart3 className="h-6 w-6" />}
        />
      ) : (
        <TableWrapper>
          <TableHeader>
            <TableRow>
              {reportData.headers.map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {reportData.rows.map((r, idx) => (
              <TableRow key={idx}>
                {r.cells.map((cell, cIdx) => (
                  <TableCell key={cIdx} className="text-xs">
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </TableWrapper>
      )}
    </div>
  );
}
