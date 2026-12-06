"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Eye, Search } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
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
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Pagination } from "@/components/dashboard/pagination";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDate, formatINR } from "@/lib/utils";
import type { SubscriptionRecord } from "@/types/fixora";

const PAGE_SIZE = 12;

export default function SubscriptionsPage() {
  const { globalSearch } = useAdminSession();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SubscriptionRecord | null>(null);

  const subsQuery = useQuery({
    queryKey: ["admin", "subscriptions", statusFilter, roleFilter],
    queryFn: ({ signal }) =>
      adminApi.getSubscriptions(
        {
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          role: roleFilter !== "ALL" ? roleFilter : undefined,
        },
        signal
      ),
  });

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (subsQuery.data?.subscriptions ?? []).filter((s) => {
      if (combinedSearch) {
        const hay = `${s._id} ${s.planName} ${s.planId} ${s.user?.name || ""} ${s.user?.email || ""} ${s.razorpayOrderId || ""}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [subsQuery.data, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (subsQuery.isError) {
    return (
      <ErrorState
        description={
          subsQuery.error instanceof Error
            ? subsQuery.error.message
            : "Failed to load subscriptions."
        }
        onRetry={() => subsQuery.refetch()}
      />
    );
  }

  const summary = subsQuery.data?.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Active Subscriptions</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Monitor active, pending, expired, and historical owner & workshop subscriptions.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Active Subscriptions"
          value={summary?.activeCount ?? null}
          loading={subsQuery.isLoading}
          tone="success"
        />
        <StatCard
          title="Expired Subscriptions"
          value={summary?.expiredCount ?? null}
          loading={subsQuery.isLoading}
          tone="warning"
        />
        <StatCard
          title="Captured Subscription Revenue"
          value={
            summary?.totalSubscriptionRevenue !== undefined
              ? formatINR(summary.totalSubscriptionRevenue)
              : null
          }
          loading={subsQuery.isLoading}
          tone="primary"
        />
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
              placeholder="Search subscriber name, email, plan, or Razorpay order ID..."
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
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING">PENDING</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="REPLACED">REPLACED</option>
          </Select>
          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Roles</option>
            <option value="owner">Vehicle Owners</option>
            <option value="workshop">Garage Owners</option>
          </Select>
        </div>
      </Card>

      {subsQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Subscriptions Found"
          description="No subscription records match your active filter."
          icon={<CreditCard className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Subscriber</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Activated</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((s) => (
                <TableRow key={s._id}>
                  <TableCell>
                    <p className="font-medium text-[#0F172A]">
                      {s.user?.name || s.userId}
                    </p>
                    <p className="text-xs text-[#64748B]">{s.user?.email || "—"}</p>
                  </TableCell>
                  <TableCell className="capitalize text-xs">{s.userRole}</TableCell>
                  <TableCell>
                    <p className="font-semibold text-[#0F172A]">{s.planName}</p>
                    <p className="text-[11px] text-[#64748B] capitalize">
                      {s.billingCycle}
                    </p>
                  </TableCell>
                  <TableCell className="font-medium">{formatINR(s.amount)}</TableCell>
                  <TableCell>
                    <StatusBadge status={s.subscriptionStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.paymentStatus} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDate(s.startDate)}
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {s.expiryDate ? formatDate(s.expiryDate) : "No Expiry"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(s)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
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
        title={selected ? `${selected.planName} Subscription` : "Subscription"}
        description={selected ? `Record ID: ${selected._id}` : undefined}
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div>
                <p className="text-[#64748B]">Subscriber</p>
                <p className="font-semibold text-[#0F172A]">
                  {selected.user?.name || selected.userId}
                </p>
                <p className="text-[#64748B]">{selected.user?.email || "—"}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Amount & Cycle</p>
                <p className="font-semibold text-[#0F172A]">
                  {formatINR(selected.amount)} ({selected.billingCycle})
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Entitlements Snapshot</p>
                <p className="text-[#0F172A]">
                  Vehicles: {selected.vehicleLimit === -1 ? "Unlimited" : selected.vehicleLimit} ·
                  Complaints: {selected.complaintLimit === -1 ? "Unlimited" : selected.complaintLimit} ·
                  AI Scans: {selected.aiUsageLimit === -1 ? "Unlimited" : selected.aiUsageLimit}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Razorpay References</p>
                <p className="font-mono text-[#0F172A]">
                  Order: {selected.razorpayOrderId || "—"}
                </p>
                <p className="font-mono text-[#64748B]">
                  Payment: {selected.razorpayPaymentId || "—"}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
