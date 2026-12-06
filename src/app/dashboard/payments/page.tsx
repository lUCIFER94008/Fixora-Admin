"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Eye,
  IndianRupee,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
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
import { downloadCsv, formatDateTime, formatINR } from "@/lib/utils";
import type { PaymentRecord } from "@/types/fixora";

export default function PaymentsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [purposeFilter, setPurposeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<PaymentRecord | null>(null);
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);

  const effectiveSearch = (search || globalSearch).trim();

  const paymentsQuery = useQuery({
    queryKey: [
      "admin",
      "payments",
      page,
      statusFilter,
      purposeFilter,
      effectiveSearch,
    ],
    queryFn: ({ signal }) =>
      adminApi.getPayments(
        {
          page,
          limit: 20,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          purpose: purposeFilter !== "ALL" ? purposeFilter : undefined,
          search: effectiveSearch || undefined,
        },
        signal
      ),
  });

  const syncMutation = useMutation({
    mutationFn: (paymentId: string) => adminApi.syncPayment(paymentId),
    onSuccess: (res) => {
      toast({
        title: "Gateway sync completed",
        description: `Status: ${res.payment.finalStatus}`,
        variant: "success",
      });
      setSelected(res.payment);
      queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Sync failed",
        description: err.message,
        variant: "error",
      });
    },
  });

  const refundMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      adminApi.refundPayment(id, { reason }),
    onSuccess: (res) => {
      toast({
        title: "Refund processed",
        description: `Payment ${res.payment.internalPaymentReference} status: ${res.payment.refundStatus}`,
        variant: "success",
      });
      setRefundTarget(null);
      setSelected(res.payment);
      queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Refund failed",
        description: err.message,
        variant: "error",
      });
      setRefundTarget(null);
    },
  });

  const payments = useMemo(
    () => paymentsQuery.data?.payments ?? [],
    [paymentsQuery.data]
  );

  const handleExport = () => {
    downloadCsv(
      `fixora-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Internal Reference",
        "Razorpay Order ID",
        "Razorpay Payment ID",
        "Payer ID",
        "Payer Role",
        "Purpose",
        "Amount",
        "Currency",
        "Method",
        "Gateway Status",
        "Review Status",
        "Final Status",
        "Date",
      ],
      payments.map((p) => [
        p.internalPaymentReference,
        p.razorpayOrderId || "—",
        p.razorpayPaymentId || "—",
        p.userId,
        p.userRole,
        p.purpose,
        p.amount,
        p.currency,
        p.paymentMethod || "razorpay",
        p.gatewayStatus,
        p.reviewStatus,
        p.finalStatus,
        formatDateTime(p.createdAt),
      ])
    );
    toast({
      title: "Financial report exported",
      description: `Exported ${payments.length} payment record(s).`,
      variant: "success",
    });
  };

  if (paymentsQuery.isError) {
    return (
      <ErrorState
        description={
          paymentsQuery.error instanceof Error
            ? paymentsQuery.error.message
            : "Failed to load payments."
        }
        onRetry={() => paymentsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Razorpay Payments</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Verify Razorpay gateway statuses, inspect payment audit logs, and initiate authorized refunds.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={payments.length === 0}>
          <Download className="h-4 w-4" />
          Export Financial CSV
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
              placeholder="Search reference, Razorpay order ID, payment ID, garage..."
              className="pl-9"
            />
          </div>
          <Select
            value={purposeFilter}
            onChange={(e) => {
              setPurposeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Purposes</option>
            <option value="SUBSCRIPTION_PLAN">Subscription Plan</option>
            <option value="REPAIR_BOOKING">Repair Booking</option>
            <option value="REPAIR_INVOICE">Repair Invoice</option>
            <option value="REPAIR_SERVICE">Repair Service</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Final Statuses</option>
            <option value="PENDING_REVIEW">PENDING_REVIEW</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="GATEWAY_VERIFIED">GATEWAY_VERIFIED</option>
            <option value="PAYMENT_PENDING">PAYMENT_PENDING</option>
            <option value="FAILED">FAILED</option>
            <option value="REFUNDED">REFUNDED</option>
          </Select>
        </div>
      </Card>

      {paymentsQuery.isLoading ? (
        <TableSkeleton />
      ) : payments.length === 0 ? (
        <EmptyState
          title="No Payments Found"
          description="No Razorpay payment records match your search filters."
          icon={<IndianRupee className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Razorpay IDs</TableHead>
                <TableHead>Payer & Purpose</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Gateway</TableHead>
                <TableHead>Approval</TableHead>
                <TableHead>Final Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p._id}>
                  <TableCell>
                    <p className="font-mono text-xs font-semibold text-[#0F172A]">
                      {p.internalPaymentReference}
                    </p>
                    <p className="text-[11px] uppercase text-[#64748B]">
                      {p.paymentMethod || "razorpay"}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-[#64748B]">
                    <p>Ord: {p.razorpayOrderId || "—"}</p>
                    <p>Pay: {p.razorpayPaymentId || "—"}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium capitalize text-[#0F172A]">
                      {p.userRole} · {p.purpose.replaceAll("_", " ")}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {p.planId || p.bookingId || p.invoiceId || p.userId}
                    </p>
                  </TableCell>
                  <TableCell className="font-semibold text-[#0F172A]">
                    {formatINR(p.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.gatewayStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.reviewStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.finalStatus} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDateTime(p.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(p)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableWrapper>

          <Pagination
            page={paymentsQuery.data?.pagination?.page || 1}
            totalPages={paymentsQuery.data?.pagination?.totalPages || 1}
            totalItems={paymentsQuery.data?.pagination?.total || payments.length}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={
          selected
            ? `Payment ${selected.internalPaymentReference}`
            : "Payment Details"
        }
        description={
          selected
            ? `Created ${formatDateTime(selected.createdAt)} · Settlement: ${selected.settlementStatus}`
            : undefined
        }
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div>
                <p className="text-[#64748B]">Amount</p>
                <p className="text-base font-bold text-[#0F172A]">
                  {formatINR(selected.amount)} ({selected.currency})
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Status</p>
                <div className="mt-1 flex gap-1.5">
                  <StatusBadge status={selected.gatewayStatus} />
                  <StatusBadge status={selected.finalStatus} />
                </div>
              </div>
              <div>
                <p className="text-[#64748B]">Razorpay Order ID</p>
                <p className="font-mono text-[#0F172A]">
                  {selected.razorpayOrderId || "—"}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Razorpay Payment ID</p>
                <p className="font-mono text-[#0F172A]">
                  {selected.razorpayPaymentId || "—"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {selected.razorpayOrderId ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={syncMutation.isPending}
                  onClick={() => syncMutation.mutate(selected._id)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync from Razorpay
                </Button>
              ) : null}

              {selected.gatewayStatus === "GATEWAY_VERIFIED" &&
              selected.refundStatus === "NONE" ? (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setRefundTarget(selected)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Initiate Refund
                </Button>
              ) : null}
            </div>

            <div>
              <h4 className="font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Gateway & Admin Audit Logs ({selected.auditLogs?.length || 0})
              </h4>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {(selected.auditLogs || []).map((log, i) => (
                  <div
                    key={`${log.action}-${i}`}
                    className="rounded-lg border border-[#E2E8F0] p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">
                        {log.action}
                      </span>
                      <span className="text-[#64748B]">
                        {formatDateTime(log.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#64748B]">
                      Actor: {log.actorRole} ({log.actorId}) · {log.note || "—"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        onConfirm={async (reason) => {
          if (!refundTarget) return;
          await refundMutation.mutateAsync({ id: refundTarget._id, reason });
        }}
        title="Initiate Razorpay Refund"
        description={`Issue a refund for ${refundTarget?.internalPaymentReference} (${formatINR(refundTarget?.amount)})?`}
        confirmLabel="Confirm Refund"
        variant="destructive"
        requireReason
        reasonLabel="Refund Reason"
        loading={refundMutation.isPending}
      />
    </div>
  );
}
