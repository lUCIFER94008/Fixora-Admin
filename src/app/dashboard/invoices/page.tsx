"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, FileText, Printer } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { Button } from "@/components/ui/button";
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
import {
  BackendGapBanner,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDate, formatINR } from "@/lib/utils";
import type { InvoiceRecord } from "@/types/fixora";

export default function InvoicesPage() {
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );

  const invoicesQuery = useQuery({
    queryKey: ["admin", "invoices"],
    queryFn: ({ signal }) => adminApi.getInvoices(signal),
  });

  const paymentsQuery = useQuery({
    queryKey: ["admin", "payments", "receipts"],
    queryFn: ({ signal }) =>
      adminApi.getPayments({ status: "APPROVED", limit: 30 }, signal),
  });

  if (invoicesQuery.isError) {
    return (
      <ErrorState
        description={
          invoicesQuery.error instanceof Error
            ? invoicesQuery.error.message
            : "Failed to load invoices."
        }
        onRetry={() => invoicesQuery.refetch()}
      />
    );
  }

  const invoices = invoicesQuery.data?.invoices ?? [];
  const receipts = paymentsQuery.data?.payments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Invoices & Payment Receipts
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Repair workshop invoices and approved Razorpay payment receipts.
          </p>
        </div>
        <Button variant="outline" onClick={() => window.print()} className="no-print">
          <Printer className="h-4 w-4" />
          Print Ledger
        </Button>
      </div>

      {invoicesQuery.data && !invoicesQuery.data.invoicesEndpointAvailable ? (
        <BackendGapBanner
          title="Aggregated Invoice Ledger (Missing GET /api/admin/invoices)"
          message={
            invoicesQuery.data.note ||
            "Invoices are retrieved from per-complaint /api/complaints/[id]/invoice endpoints until a dedicated /api/admin/invoices endpoint is added."
          }
        />
      ) : null}

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Workshop Repair Invoices ({invoices.length})
        </h2>
        {invoicesQuery.isLoading ? (
          <TableSkeleton rows={4} />
        ) : invoices.length === 0 ? (
          <EmptyState
            title="No Repair Invoices"
            description="No workshop repair invoices found across recent complaints."
            icon={<FileText className="h-6 w-6" />}
          />
        ) : (
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice ID</TableHead>
                <TableHead>Complaint ID</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead>Tax / Discount</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv._id}>
                  <TableCell className="font-mono text-xs">{inv._id}</TableCell>
                  <TableCell className="font-mono text-xs text-[#64748B]">
                    {inv.complaint_id}
                  </TableCell>
                  <TableCell className="text-xs">{inv.items.length} item(s)</TableCell>
                  <TableCell>{formatINR(inv.subtotal)}</TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    +{formatINR(inv.tax)} / -{formatINR(inv.discount)}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {formatINR(inv.total)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={inv.status} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDate(inv.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedInvoice(inv)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableWrapper>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Approved Razorpay Receipts ({receipts.length})
        </h2>
        {paymentsQuery.isLoading ? (
          <TableSkeleton rows={4} />
        ) : receipts.length === 0 ? (
          <EmptyState
            title="No Approved Payment Receipts"
            description="Approved Razorpay payment receipts will appear here."
          />
        ) : (
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt Reference</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Razorpay Payment ID</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Approved At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receipts.map((p) => (
                <TableRow key={p._id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {p.internalPaymentReference}
                  </TableCell>
                  <TableCell className="text-xs">
                    {p.purpose.replaceAll("_", " ")}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[#64748B]">
                    {p.razorpayPaymentId || "—"}
                  </TableCell>
                  <TableCell className="font-semibold">
                    {formatINR(p.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.finalStatus} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDate(p.reviewedAt || p.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </TableWrapper>
        )}
      </div>

      <Modal
        open={!!selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        title="Repair Invoice Breakdown"
        description={selectedInvoice ? `Invoice ${selectedInvoice._id}` : undefined}
        className="max-w-lg"
      >
        {selectedInvoice ? (
          <div className="space-y-4 text-xs">
            <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
              {selectedInvoice.items.map((item, idx) => (
                <div key={idx} className="flex justify-between p-3">
                  <span className="font-medium text-[#0F172A]">
                    {item.description}
                  </span>
                  <span className="font-semibold">{formatINR(item.cost)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[#64748B]">
                Subtotal: {formatINR(selectedInvoice.subtotal)}
              </p>
              <p className="text-[#64748B]">Tax: {formatINR(selectedInvoice.tax)}</p>
              <p className="text-[#64748B]">
                Discount: -{formatINR(selectedInvoice.discount)}
              </p>
              <p className="text-base font-bold text-[#0F172A]">
                Total: {formatINR(selectedInvoice.total)}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
