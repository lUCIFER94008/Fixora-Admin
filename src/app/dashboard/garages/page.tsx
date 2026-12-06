"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  MapPin,
  Search,
  ShieldAlert,
  Star,
  XCircle,
} from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { MapPreviewCard } from "@/components/dashboard/map-preview-card";
import { Pagination } from "@/components/dashboard/pagination";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDate, getGoogleMapsUrl, sanitizeId } from "@/lib/utils";
import type { WorkshopRecord } from "@/types/fixora";

const PAGE_SIZE = 10;

export default function GaragesManagementPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [verifyFilter, setVerifyFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedGarage, setSelectedGarage] = useState<WorkshopRecord | null>(null);
  const [actionConfirm, setActionConfirm] = useState<{
    garage: WorkshopRecord;
    type: "APPROVE" | "REJECT" | "SUSPEND" | "ACTIVATE";
  } | null>(null);

  const workshopsQuery = useQuery({
    queryKey: ["admin", "workshops"],
    queryFn: ({ signal }) => adminApi.getWorkshops(signal),
  });

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const verifyMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      reason,
    }: {
      id: string;
      decision: "APPROVE" | "REJECT";
      reason?: string;
    }) => adminApi.verifyWorkshop(id, { decision, reason }),
    onSuccess: () => {
      toast({
        title: "Workshop verification updated",
        description: "Garage registry updated on FIXORA backend.",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "workshops"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      setActionConfirm(null);
    },
    onError: (err: Error) => {
      toast({
        title: "Verification action failed",
        description: err.message,
        variant: "error",
      });
      setActionConfirm(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: "Open" | "Suspended";
      reason?: string;
    }) => adminApi.updateWorkshopStatus(id, { status, reason }),
    onSuccess: () => {
      toast({
        title: "Garage status updated",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "workshops"] });
      setActionConfirm(null);
    },
    onError: (err: Error) => {
      toast({
        title: "Status update unavailable",
        description: err.message,
        variant: "error",
      });
      setActionConfirm(null);
    },
  });

  const garageJobStats = useMemo(() => {
    const map = new Map<string, { active: number; completed: number }>();
    for (const b of overviewQuery.data?.bookings ?? []) {
      const key = b.workshopId;
      const cur = map.get(key) || { active: 0, completed: 0 };
      if (b.status === "Completed") cur.completed += 1;
      else if (["Pending", "Accepted", "In Progress"].includes(b.status)) {
        cur.active += 1;
      }
      map.set(key, cur);
    }
    return map;
  }, [overviewQuery.data?.bookings]);

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (workshopsQuery.data ?? []).filter((w) => {
      if (verifyFilter === "VERIFIED" && !w.is_verified) return false;
      if (verifyFilter === "PENDING" && w.is_verified) return false;
      if (combinedSearch) {
        const ownerName =
          typeof w.owner_id === "object" ? w.owner_id?.name || "" : "";
        const hay = `${w.name} ${ownerName} ${w.address} ${w.city || ""} ${w.phone} ${(w.services || []).join(" ")}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [workshopsQuery.data, verifyFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const selectedGarageData = useMemo(() => {
    if (!selectedGarage) return null;
    const ownerUserId = sanitizeId(selectedGarage.owner_id);
    const complaints = (overviewQuery.data?.complaints ?? []).filter(
      (c) =>
        sanitizeId(c.workshop_id) === ownerUserId ||
        sanitizeId(c.workshop_id) === selectedGarage._id
    );
    const bookings = (overviewQuery.data?.bookings ?? []).filter(
      (b) => b.workshopId === selectedGarage._id || b.workshopId === ownerUserId
    );
    const subscriptions = (overviewQuery.data?.subscriptions ?? []).filter(
      (s) => s.userId === ownerUserId
    );
    return { complaints, bookings, subscriptions };
  }, [selectedGarage, overviewQuery.data]);

  if (workshopsQuery.isError) {
    return (
      <ErrorState
        description={
          workshopsQuery.error instanceof Error
            ? workshopsQuery.error.message
            : "Failed to load garages."
        }
        onRetry={() => workshopsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Garage Owners</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Inspect partner workshops, verification documents, GPS coordinates, repair jobs, and subscriptions.
        </p>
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
              placeholder="Search garage name, owner, city, service..."
              className="pl-9"
            />
          </div>
          <Select
            value={verifyFilter}
            onChange={(e) => {
              setVerifyFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Verification States</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending Verification</option>
          </Select>
        </div>
      </Card>

      {workshopsQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Garages Found"
          description="No registered workshops match the active filters."
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Garage / Owner</TableHead>
                <TableHead>Contact & Address</TableHead>
                <TableHead>Services</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead>Jobs (Active / Done)</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((w) => {
                const owner = typeof w.owner_id === "object" ? w.owner_id : null;
                const jobs = garageJobStats.get(w._id) || { active: 0, completed: 0 };
                const mapsUrl = getGoogleMapsUrl(
                  w.latitude,
                  w.longitude,
                  `${w.name} ${w.address}`
                );

                return (
                  <TableRow key={w._id}>
                    <TableCell>
                      <p className="font-semibold text-[#0F172A]">{w.name}</p>
                      <p className="text-xs text-[#64748B]">
                        Owner: {owner?.name || "—"}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {Number(w.rating || 5).toFixed(1)} ({w.review_count || 0})
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs text-[#0F172A]">{w.phone}</p>
                      <p className="text-xs text-[#64748B] max-w-[220px] truncate">
                        {w.address}
                      </p>
                      {mapsUrl ? (
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                        >
                          <MapPin className="h-3 w-3" /> Maps
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {(w.services || []).slice(0, 3).map((s) => (
                          <Badge key={s} variant="secondary">
                            {s}
                          </Badge>
                        ))}
                        {(w.services || []).length > 3 ? (
                          <Badge variant="outline">
                            +{(w.services || []).length - 3}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={w.is_verified ? "Verified" : "Unverified"}
                      />
                    </TableCell>
                    <TableCell>
                      <Badge variant={w.subscriptionPlan ? "default" : "secondary"}>
                        {w.subscriptionPlan || "No Active Plan"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {jobs.active} / {jobs.completed}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDate(w.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedGarage(w)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        {!w.is_verified ? (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() =>
                              setActionConfirm({ garage: w, type: "APPROVE" })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              setActionConfirm({
                                garage: w,
                                type:
                                  w.current_status === "Suspended"
                                    ? "ACTIVATE"
                                    : "SUSPEND",
                              })
                            }
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {w.current_status === "Suspended"
                              ? "Activate"
                              : "Suspend"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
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

      {/* Garage Profile Modal */}
      <Modal
        open={!!selectedGarage}
        onClose={() => setSelectedGarage(null)}
        title={selectedGarage?.name || "Garage Profile"}
        description={selectedGarage ? `Workshop ID: ${selectedGarage._id}` : undefined}
      >
        {selectedGarage && selectedGarageData ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <p className="text-[#64748B]">Owner Name</p>
                <p className="font-medium text-[#0F172A]">
                  {typeof selectedGarage.owner_id === "object"
                    ? selectedGarage.owner_id?.name || "—"
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Owner Email / Phone</p>
                <p className="font-medium text-[#0F172A]">
                  {typeof selectedGarage.owner_id === "object"
                    ? `${selectedGarage.owner_id?.email || "—"} · ${selectedGarage.phone}`
                    : selectedGarage.phone}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">GST Number</p>
                <p className="font-mono font-medium text-[#0F172A]">
                  {selectedGarage.gst_number || "Not provided"}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Working Hours & Capacity</p>
                <p className="font-medium text-[#0F172A]">
                  {selectedGarage.working_hours || "—"} · Capacity{" "}
                  {selectedGarage.capacity}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Certifications</p>
                <p className="font-medium text-[#0F172A]">
                  {selectedGarage.certifications?.length
                    ? selectedGarage.certifications.join(", ")
                    : "None uploaded"}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Performance Rating</p>
                <p className="font-medium text-[#0F172A]">
                  {selectedGarage.rating}/5 ({selectedGarage.review_count} reviews)
                </p>
              </div>
            </div>

            <MapPreviewCard
              latitude={selectedGarage.latitude}
              longitude={selectedGarage.longitude}
              address={`${selectedGarage.address}${selectedGarage.city ? `, ${selectedGarage.city}` : ""}${selectedGarage.state ? `, ${selectedGarage.state}` : ""}`}
            />

            <div className="flex flex-wrap gap-2">
              {!selectedGarage.is_verified ? (
                <>
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() =>
                      setActionConfirm({ garage: selectedGarage, type: "APPROVE" })
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Verification
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      setActionConfirm({ garage: selectedGarage, type: "REJECT" })
                    }
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Verification
                  </Button>
                </>
              ) : null}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Assigned Complaints ({selectedGarageData.complaints.length})
              </h4>
              {selectedGarageData.complaints.length === 0 ? (
                <p className="text-xs text-[#64748B]">No complaints assigned to this garage.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedGarageData.complaints.slice(0, 5).map((c) => (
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
                Repair Bookings ({selectedGarageData.bookings.length})
              </h4>
              {selectedGarageData.bookings.length === 0 ? (
                <p className="text-xs text-[#64748B]">No bookings recorded.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedGarageData.bookings.slice(0, 5).map((b) => (
                    <div
                      key={b._id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span>
                        {b.bookingId} · {b.vehicleName}
                      </span>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={!!actionConfirm}
        onClose={() => setActionConfirm(null)}
        onConfirm={async (reason) => {
          if (!actionConfirm) return;
          if (actionConfirm.type === "APPROVE") {
            await verifyMutation.mutateAsync({
              id: actionConfirm.garage._id,
              decision: "APPROVE",
            });
          } else if (actionConfirm.type === "REJECT") {
            await verifyMutation.mutateAsync({
              id: actionConfirm.garage._id,
              decision: "REJECT",
              reason,
            });
          } else {
            await statusMutation.mutateAsync({
              id: actionConfirm.garage._id,
              status: actionConfirm.type === "SUSPEND" ? "Suspended" : "Open",
              reason,
            });
          }
        }}
        title={
          actionConfirm?.type === "APPROVE"
            ? "Approve Garage Verification"
            : actionConfirm?.type === "REJECT"
              ? "Reject Garage Verification"
              : actionConfirm?.type === "SUSPEND"
                ? "Suspend Garage"
                : "Activate Garage"
        }
        description={
          actionConfirm
            ? `Confirm ${actionConfirm.type.toLowerCase()} action for ${actionConfirm.garage.name}.`
            : ""
        }
        confirmLabel="Confirm"
        variant={
          actionConfirm?.type === "APPROVE" || actionConfirm?.type === "ACTIVATE"
            ? "success"
            : "destructive"
        }
        requireReason={actionConfirm?.type !== "APPROVE"}
        loading={verifyMutation.isPending || statusMutation.isPending}
      />
    </div>
  );
}
