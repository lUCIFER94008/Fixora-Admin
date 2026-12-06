"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Download, Eye, Search } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Pagination } from "@/components/dashboard/pagination";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDate, formatINR } from "@/lib/utils";
import type { BookingRecord, BookingStatus } from "@/types/fixora";

const BOOKING_STATUSES: BookingStatus[] = [
  "Pending",
  "Accepted",
  "In Progress",
  "Rejected",
  "Completed",
  "Cancelled",
];

const PAGE_SIZE = 10;

export default function BookingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<BookingRecord | null>(null);
  const [editStatus, setEditStatus] = useState<BookingStatus>("Pending");
  const [editEstimated, setEditEstimated] = useState("");
  const [editFinal, setEditFinal] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const bookingsQuery = useQuery({
    queryKey: ["admin", "bookings"],
    queryFn: async ({ signal }) => {
      const res = await adminApi.getBookings({}, signal);
      return Array.isArray(res) ? res : res.bookings || [];
    },
  });

  const invoiceQuery = useQuery({
    queryKey: ["admin", "complaint-invoice", selected?.complaintId],
    queryFn: ({ signal }) =>
      adminApi.getComplaintInvoice(selected!.complaintId!, signal),
    enabled: Boolean(selected?.complaintId),
    retry: 0,
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      estimatedCost,
      finalCost,
    }: {
      id: string;
      status: BookingStatus;
      estimatedCost?: number;
      finalCost?: number;
    }) =>
      adminApi.updateBookingStatus(id, {
        status,
        estimatedCost,
        finalCost,
      }),
    onSuccess: (updated) => {
      toast({
        title: "Booking status updated",
        description: `${updated.bookingId} updated to ${updated.status}.`,
        variant: "success",
      });
      setSelected(updated);
      setConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Booking update failed",
        description: err.message,
        variant: "error",
      });
      setConfirmOpen(false);
    },
  });

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (bookingsQuery.data ?? []).filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (combinedSearch) {
        const hay = `${b.bookingId} ${b.ownerName} ${b.vehicleName} ${b.vehicleRegNumber || ""} ${b.workshopName} ${b.serviceType || ""}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [bookingsQuery.data, statusFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openDetail = (b: BookingRecord) => {
    setSelected(b);
    setEditStatus(b.status);
    setEditEstimated(
      b.estimatedCost !== undefined && b.estimatedCost !== null
        ? String(b.estimatedCost)
        : ""
    );
    setEditFinal(
      b.finalCost !== undefined && b.finalCost !== null
        ? String(b.finalCost)
        : ""
    );
  };

  const handleExport = () => {
    downloadCsv(
      `fixora-bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Booking ID",
        "Owner",
        "Vehicle",
        "Registration #",
        "Garage",
        "Service Type",
        "Preferred Date",
        "Preferred Time",
        "Estimated Cost",
        "Final Cost",
        "Booking Status",
        "Payment Status",
      ],
      filtered.map((b) => [
        b.bookingId,
        b.ownerName,
        b.vehicleName,
        b.vehicleRegNumber || "—",
        b.workshopName,
        b.serviceType || "General Service",
        b.preferredDate,
        b.preferredTime,
        b.estimatedCost ?? "",
        b.finalCost ?? "",
        b.status,
        b.paymentStatus || "UNPAID",
      ])
    );
    toast({
      title: "Booking report exported",
      description: `Exported ${filtered.length} booking record(s).`,
      variant: "success",
    });
  };

  if (bookingsQuery.isError) {
    return (
      <ErrorState
        description={
          bookingsQuery.error instanceof Error
            ? bookingsQuery.error.message
            : "Failed to load repair bookings."
        }
        onRetry={() => bookingsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Repair Bookings</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Monitor scheduled garage service slots, repair lifecycle transitions, cancellations, and linked invoices.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export Booking Report
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search booking ID, owner, vehicle, plate, garage..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            {BOOKING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {bookingsQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Repair Bookings Found"
          description="No booking records match the current filters."
          icon={<CalendarCheck className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Booking ID</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Garage</TableHead>
                <TableHead>Service Type</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Est / Final Cost</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((b) => (
                <TableRow key={b._id}>
                  <TableCell className="font-mono text-xs font-semibold text-[#0F172A]">
                    {b.bookingId}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-[#0F172A]">{b.ownerName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {b.ownerPhone || b.ownerEmail || "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-[#0F172A]">
                      {b.vehicleName}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {b.vehicleRegNumber || "—"}
                    </p>
                  </TableCell>
                  <TableCell className="text-xs">{b.workshopName}</TableCell>
                  <TableCell className="text-xs">
                    {b.serviceType || "General Service"}
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>{b.preferredDate}</p>
                    <p className="text-[#64748B]">{b.preferredTime}</p>
                  </TableCell>
                  <TableCell className="text-xs">
                    <p>
                      Est:{" "}
                      {b.estimatedCost !== undefined
                        ? formatINR(b.estimatedCost)
                        : "—"}
                    </p>
                    <p className="text-[#64748B]">
                      Final:{" "}
                      {b.finalCost !== undefined ? formatINR(b.finalCost) : "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={b.status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={b.paymentStatus || "UNPAID"} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openDetail(b)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Manage
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableWrapper>

          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Booking ${selected.bookingId}` : "Booking Details"}
        description={
          selected
            ? `Booked ${formatDate(selected.bookingDate || selected.createdAt)} · ${selected.workshopName}`
            : undefined
        }
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <p className="text-[#64748B]">Customer</p>
                <p className="font-semibold text-[#0F172A]">{selected.ownerName}</p>
                <p className="text-[#64748B]">{selected.ownerEmail || selected.ownerPhone}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Vehicle</p>
                <p className="font-semibold text-[#0F172A]">{selected.vehicleName}</p>
                <p className="font-mono text-[#64748B]">{selected.vehicleRegNumber || "—"}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Scheduled Slot</p>
                <p className="font-semibold text-[#0F172A]">
                  {selected.preferredDate} at {selected.preferredTime}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Linked Complaint ID</p>
                <p className="font-mono text-[#0F172A]">
                  {selected.complaintId || "None"}
                </p>
              </div>
            </div>

            {selected.notes || selected.complaintDescription ? (
              <div className="rounded-xl border border-[#E2E8F0] p-3 text-xs">
                <p className="font-semibold text-[#64748B] uppercase">Customer Notes</p>
                <p className="mt-1 text-[#0F172A]">
                  {selected.notes || selected.complaintDescription}
                </p>
              </div>
            ) : null}

            {selected.complaintId ? (
              <div className="rounded-xl border border-[#E2E8F0] p-3 text-xs">
                <p className="font-semibold text-[#64748B] uppercase mb-1">
                  Linked Repair Invoice
                </p>
                {invoiceQuery.isLoading ? (
                  <p className="text-[#64748B]">Loading invoice...</p>
                ) : invoiceQuery.data ? (
                  <div className="flex items-center justify-between">
                    <span>
                      Total: <strong>{formatINR(invoiceQuery.data.total)}</strong> (
                      {invoiceQuery.data.items.length} line item(s))
                    </span>
                    <StatusBadge status={invoiceQuery.data.status} />
                  </div>
                ) : (
                  <p className="text-[#64748B]">No invoice generated yet for this booking.</p>
                )}
              </div>
            ) : null}

            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Authorized Booking Status Update
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Status
                  </label>
                  <Select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as BookingStatus)}
                    className="w-full"
                  >
                    {BOOKING_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Estimated Cost (INR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={editEstimated}
                    onChange={(e) => setEditEstimated(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Final Cost (INR)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={editFinal}
                    onChange={(e) => setEditFinal(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setConfirmOpen(true)}>
                  Update Booking Lifecycle
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          if (!selected) return;
          const est = editEstimated.trim() ? Number(editEstimated) : undefined;
          const fin = editFinal.trim() ? Number(editFinal) : undefined;
          await statusMutation.mutateAsync({
            id: selected._id,
            status: editStatus,
            ...(est !== undefined && Number.isFinite(est) ? { estimatedCost: est } : {}),
            ...(fin !== undefined && Number.isFinite(fin) ? { finalCost: fin } : {}),
          });
        }}
        title="Confirm Booking Status Update"
        description={`Transition booking ${selected?.bookingId} to "${editStatus}"?`}
        confirmLabel="Update Booking"
        variant={
          editStatus === "Cancelled" || editStatus === "Rejected"
            ? "destructive"
            : "default"
        }
        loading={statusMutation.isPending}
      />
    </div>
  );
}
