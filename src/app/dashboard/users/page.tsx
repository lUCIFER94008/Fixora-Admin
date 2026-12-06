"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, Search, UserCheck, UserX } from "lucide-react";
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
  BackendGapBanner,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDate, sanitizeId } from "@/lib/utils";
import type { DerivedUserSummary } from "@/types/fixora";

const PAGE_SIZE = 12;

export default function VehicleOwnersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<DerivedUserSummary | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    user: DerivedUserSummary;
    nextStatus: "ACTIVE" | "SUSPENDED";
  } | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: ({ signal }) => adminApi.getUsers(signal),
  });

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: "ACTIVE" | "SUSPENDED";
      reason?: string;
    }) => adminApi.updateUserStatus(id, { status, reason }),
    onSuccess: () => {
      toast({
        title: "Account status updated",
        description: "User account status saved on FIXORA backend.",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      setConfirmTarget(null);
    },
    onError: (err: Error) => {
      toast({
        title: "Action not completed",
        description: err.message,
        variant: "error",
      });
      setConfirmTarget(null);
    },
  });

  const owners = useMemo(
    () => (usersQuery.data?.users ?? []).filter((u) => u.role === "owner"),
    [usersQuery.data]
  );

  const plans = useMemo(
    () => Array.from(new Set(owners.map((u) => u.subscriptionPlan).filter(Boolean))),
    [owners]
  );

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return owners.filter((u) => {
      if (
        statusFilter !== "ALL" &&
        u.accountStatus.toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (planFilter !== "ALL" && u.subscriptionPlan !== planFilter) {
        return false;
      }
      if (combinedSearch) {
        const hay = `${u._id} ${u.name} ${u.email} ${u.phone} ${u.subscriptionPlan}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [owners, statusFilter, planFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Related records for profile inspection
  const selectedDetails = useMemo(() => {
    if (!selectedUser) return null;
    const complaints = (overviewQuery.data?.complaints ?? []).filter(
      (c) => sanitizeId(c.owner_id) === selectedUser._id
    );
    const bookings = (overviewQuery.data?.bookings ?? []).filter(
      (b) => b.ownerId === selectedUser._id
    );
    const subscriptions = (overviewQuery.data?.subscriptions ?? []).filter(
      (s) => s.userId === selectedUser._id
    );
    const vehiclesMap = new Map<string, { id: string; label: string; plate: string }>();
    for (const c of complaints) {
      if (c.vehicle_id && typeof c.vehicle_id === "object") {
        vehiclesMap.set(c.vehicle_id._id, {
          id: c.vehicle_id._id,
          label: `${c.vehicle_id.make} ${c.vehicle_id.model} (${c.vehicle_id.year})`,
          plate: c.vehicle_id.license_plate,
        });
      }
    }
    for (const b of bookings) {
      if (b.vehicleId && !vehiclesMap.has(b.vehicleId)) {
        vehiclesMap.set(b.vehicleId, {
          id: b.vehicleId,
          label: b.vehicleName,
          plate: b.vehicleRegNumber || "—",
        });
      }
    }
    return {
      complaints,
      bookings,
      subscriptions,
      vehicles: Array.from(vehiclesMap.values()),
    };
  }, [selectedUser, overviewQuery.data]);

  const handleExport = () => {
    downloadCsv(
      `fixora-vehicle-owners-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "User ID",
        "Full Name",
        "Email",
        "Phone",
        "Registered Vehicles",
        "Complaints",
        "Bookings",
        "Subscription Plan",
        "Account Status",
        "Registered Date",
      ],
      filtered.map((u) => [
        u._id,
        u.name,
        u.email || "—",
        u.phone || "—",
        u.vehiclesCount,
        u.complaintsCount,
        u.bookingsCount,
        u.subscriptionPlan,
        u.accountStatus,
        formatDate(u.registeredAt),
      ])
    );
    toast({
      title: "CSV exported",
      description: `Exported ${filtered.length} authorized owner record(s).`,
      variant: "success",
    });
  };

  if (usersQuery.isError) {
    return (
      <ErrorState
        description={
          usersQuery.error instanceof Error
            ? usersQuery.error.message
            : "Failed to load vehicle owners."
        }
        onRetry={() => usersQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Vehicle Owners</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Authorized directory of FIXORA vehicle owners, vehicles, complaints, bookings, and entitlements.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export Authorized CSV
        </Button>
      </div>

      {usersQuery.data && !usersQuery.data.usersEndpointAvailable ? (
        <BackendGapBanner
          title="Aggregated View (Missing Dedicated GET /api/admin/users Endpoint)"
          message={
            usersQuery.data.note ||
            "Users are aggregated strictly from real complaints, bookings, and subscriptions until GET /api/admin/users is added to the backend."
          }
        />
      ) : null}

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
              placeholder="Search by User ID, name, email, phone..."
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
            <option value="Active (Inferred)">Active</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </Select>
          <Select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Plans</option>
            {plans.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {usersQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Vehicle Owners Found"
          description="No owner records match your current search or filter criteria."
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>User ID / Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Vehicles</TableHead>
                <TableHead>Complaints</TableHead>
                <TableHead>Bookings</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((u) => (
                <TableRow key={u._id}>
                  <TableCell>
                    <p className="font-semibold text-[#0F172A]">{u.name}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">{u._id}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-[#0F172A]">{u.email || "—"}</p>
                    <p className="text-xs text-[#64748B]">{u.phone || "—"}</p>
                  </TableCell>
                  <TableCell className="font-medium">{u.vehiclesCount}</TableCell>
                  <TableCell className="font-medium">{u.complaintsCount}</TableCell>
                  <TableCell className="font-medium">{u.bookingsCount}</TableCell>
                  <TableCell>
                    <StatusBadge status={u.subscriptionPlan} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={u.accountStatus} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDate(u.registeredAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedUser(u)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Profile
                      </Button>
                      <Button
                        size="sm"
                        variant={
                          u.accountStatus.toUpperCase().includes("SUSPEND")
                            ? "success"
                            : "destructive"
                        }
                        onClick={() =>
                          setConfirmTarget({
                            user: u,
                            nextStatus: u.accountStatus
                              .toUpperCase()
                              .includes("SUSPEND")
                              ? "ACTIVE"
                              : "SUSPENDED",
                          })
                        }
                      >
                        {u.accountStatus.toUpperCase().includes("SUSPEND") ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <UserX className="h-3.5 w-3.5" />
                        )}
                        {u.accountStatus.toUpperCase().includes("SUSPEND")
                          ? "Activate"
                          : "Suspend"}
                      </Button>
                    </div>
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

      {/* Complete Profile Modal */}
      <Modal
        open={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        title={selectedUser ? `${selectedUser.name} — Owner Profile` : "Owner Profile"}
        description={selectedUser ? `User ID: ${selectedUser._id}` : undefined}
      >
        {selectedUser && selectedDetails ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <p className="text-[#64748B]">Email</p>
                <p className="font-medium text-[#0F172A]">{selectedUser.email || "—"}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Phone</p>
                <p className="font-medium text-[#0F172A]">{selectedUser.phone || "—"}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Subscription Plan</p>
                <p className="font-medium text-[#0F172A]">
                  {selectedUser.subscriptionPlan} ({selectedUser.subscriptionStatus})
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Registered Date</p>
                <p className="font-medium text-[#0F172A]">
                  {formatDate(selectedUser.registeredAt)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Registered Vehicles ({selectedDetails.vehicles.length})
              </h4>
              {selectedDetails.vehicles.length === 0 ? (
                <p className="text-xs text-[#64748B]">No vehicles recorded in complaints or bookings.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDetails.vehicles.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span className="font-medium">{v.label}</span>
                      <span className="font-mono text-[#64748B]">{v.plate}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Complaint History ({selectedDetails.complaints.length})
              </h4>
              {selectedDetails.complaints.length === 0 ? (
                <p className="text-xs text-[#64748B]">No complaints submitted.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDetails.complaints.slice(0, 6).map((c) => (
                    <div
                      key={c._id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span className="truncate pr-2 font-medium">{c.title}</span>
                      <StatusBadge status={c.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Repair Booking History ({selectedDetails.bookings.length})
              </h4>
              {selectedDetails.bookings.length === 0 ? (
                <p className="text-xs text-[#64748B]">No repair bookings.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDetails.bookings.slice(0, 6).map((b) => (
                    <div
                      key={b._id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span className="truncate pr-2 font-medium">
                        {b.bookingId} · {b.workshopName}
                      </span>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Subscription History ({selectedDetails.subscriptions.length})
              </h4>
              {selectedDetails.subscriptions.length === 0 ? (
                <p className="text-xs text-[#64748B]">No paid/historical subscription records.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDetails.subscriptions.map((s) => (
                    <div
                      key={s._id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span>
                        {s.planName} ({formatDate(s.startDate)})
                      </span>
                      <StatusBadge status={s.subscriptionStatus} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={async (reason) => {
          if (!confirmTarget) return;
          await statusMutation.mutateAsync({
            id: confirmTarget.user._id,
            status: confirmTarget.nextStatus,
            reason,
          });
        }}
        title={
          confirmTarget?.nextStatus === "SUSPENDED"
            ? "Suspend Vehicle Owner Account"
            : "Activate Vehicle Owner Account"
        }
        description={
          confirmTarget
            ? `Are you sure you want to set ${confirmTarget.user.name} (${confirmTarget.user.email || confirmTarget.user._id}) to ${confirmTarget.nextStatus}?`
            : ""
        }
        confirmLabel={
          confirmTarget?.nextStatus === "SUSPENDED" ? "Suspend Account" : "Activate Account"
        }
        variant={confirmTarget?.nextStatus === "SUSPENDED" ? "destructive" : "success"}
        requireReason
        loading={statusMutation.isPending}
      />
    </div>
  );
}
