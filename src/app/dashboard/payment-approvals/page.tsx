"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CheckSquare, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDateTime, formatINR } from "@/lib/utils";
import type { PaymentRecord } from "@/types/fixora";

export default function PaymentApprovalsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [reviewTarget, setReviewTarget] = useState<{
    payment: PaymentRecord;
    decision: "APPROVE" | "REJECT";
  } | null>(null);

  const queueQuery = useQuery({
    queryKey: ["admin", "payments", "review-queue"],
    queryFn: ({ signal }) =>
      adminApi.getPayments({ scope: "review_queue", limit: 50 }, signal),
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      paymentId,
      decision,
      reason,
    }: {
      paymentId: string;
      decision: "APPROVE" | "REJECT";
      reason?: string;
    }) => adminApi.reviewPayment(paymentId, { decision, reason }),
    onSuccess: (res) => {
      toast({
        title:
          res.payment.finalStatus === "APPROVED"
            ? "Payment approved & entitlement activated"
            : "Payment rejected",
        description: `Reference ${res.payment.internalPaymentReference} is now ${res.payment.finalStatus}.`,
        variant: res.payment.finalStatus === "APPROVED" ? "success" : "warning",
      });
      setReviewTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "activity-logs"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Review action failed",
        description: err.message,
        variant: "error",
      });
      setReviewTarget(null);
    },
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => adminApi.syncPayment(id),
    onSuccess: () => {
      toast({
        title: "Razorpay gateway synced",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "payments"] });
    },
    onError: (err: Error) => {
      toast({ title: "Sync failed", description: err.message, variant: "error" });
    },
  });

  if (queueQuery.isError) {
    return (
      <ErrorState
        description={
          queueQuery.error instanceof Error
            ? queueQuery.error.message
            : "Failed to load payment approval queue."
        }
        onRetry={() => queueQuery.refetch()}
      />
    );
  }

  const queue = queueQuery.data?.payments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Payment Approvals</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Manual Super Admin review queue for gateway-verified Razorpay payments before activating subscriptions or settling repairs.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#16A34A]/20 bg-emerald-50/70 p-4 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
        <div>
          <p className="font-semibold">Idempotent Gateway-Verified Enforcement</p>
          <p className="mt-0.5">
            Only payments confirmed as <code>GATEWAY_VERIFIED</code> by the FIXORA
            backend signature/webhook verifier can be approved. Approval atomically
            activates entitlements without creating duplicate subscriptions.
          </p>
        </div>
      </div>

      {queueQuery.isLoading ? (
        <TableSkeleton />
      ) : queue.length === 0 ? (
        <EmptyState
          title="Approval Queue Clear"
          description="No verified Razorpay payments are currently awaiting manual administrative approval."
          icon={<CheckSquare className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {queue.map((p) => {
            const isGatewayVerified = p.gatewayStatus === "GATEWAY_VERIFIED";
            return (
              <Card key={p._id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="font-mono text-sm">
                      {p.internalPaymentReference}
                    </CardTitle>
                    <CardDescription>
                      {p.purpose.replaceAll("_", " ")} · Payer role:{" "}
                      <span className="capitalize">{p.userRole}</span>
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-[#0F172A]">
                      {formatINR(p.amount)}
                    </p>
                    <StatusBadge status={p.gatewayStatus} />
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div>
                      <p className="text-[#64748B]">Razorpay Order ID</p>
                      <p className="font-mono text-[#0F172A]">
                        {p.razorpayOrderId || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Razorpay Payment ID</p>
                      <p className="font-mono text-[#0F172A]">
                        {p.razorpayPaymentId || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Plan / Reference</p>
                      <p className="font-medium text-[#0F172A]">
                        {p.planId || p.bookingId || p.invoiceId || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Submitted</p>
                      <p className="text-[#0F172A]">{formatDateTime(p.createdAt)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        Method: {(p.paymentMethod || "razorpay").toUpperCase()}
                      </Badge>
                      {p.razorpayOrderId ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={syncMutation.isPending}
                          onClick={() => syncMutation.mutate(p._id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Re-verify
                        </Button>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          setReviewTarget({ payment: p, decision: "REJECT" })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        disabled={!isGatewayVerified}
                        title={
                          isGatewayVerified
                            ? "Approve verified payment"
                            : "Cannot approve unverified payment"
                        }
                        onClick={() =>
                          setReviewTarget({ payment: p, decision: "APPROVE" })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        onConfirm={async (reason) => {
          if (!reviewTarget) return;
          await reviewMutation.mutateAsync({
            paymentId: reviewTarget.payment._id,
            decision: reviewTarget.decision,
            reason:
              reason ||
              (reviewTarget.decision === "APPROVE"
                ? "Verified and approved by Super Admin"
                : undefined),
          });
        }}
        title={
          reviewTarget?.decision === "APPROVE"
            ? "Approve Verified Payment"
            : "Reject Payment Approval"
        }
        description={
          reviewTarget
            ? `${reviewTarget.decision === "APPROVE" ? "Approve" : "Reject"} payment ${reviewTarget.payment.internalPaymentReference} (${formatINR(reviewTarget.payment.amount)})?`
            : ""
        }
        confirmLabel={
          reviewTarget?.decision === "APPROVE"
            ? "Approve & Activate"
            : "Reject Payment"
        }
        variant={
          reviewTarget?.decision === "APPROVE" ? "success" : "destructive"
        }
        requireReason={reviewTarget?.decision === "REJECT"}
        reasonLabel="Rejection Reason"
        loading={reviewMutation.isPending}
      />
    </div>
  );
}
