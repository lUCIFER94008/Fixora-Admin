"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Cpu, Download, Eye, MapPin, Search } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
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
import { ImageGallery } from "@/components/dashboard/image-gallery-modal";
import { MapPreviewCard } from "@/components/dashboard/map-preview-card";
import { Pagination } from "@/components/dashboard/pagination";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDateTime, formatINR } from "@/lib/utils";
import type { ComplaintRecord, ComplaintStatus } from "@/types/fixora";

const COMPLAINT_STATUSES: ComplaintStatus[] = [
  "Pending",
  "Accepted",
  "Inspection",
  "Repair Started",
  "Waiting Parts",
  "Completed",
  "Delivered",
  "Cancelled",
];

const PAGE_SIZE = 10;

export default function ComplaintsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ComplaintRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>("Pending");
  const [notes, setNotes] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");

  const complaintsQuery = useQuery({
    queryKey: ["admin", "complaints"],
    queryFn: ({ signal }) => adminApi.getComplaints(signal),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        status?: ComplaintStatus;
        technician_notes?: string;
        estimated_cost?: number;
      };
    }) => adminApi.updateComplaint(id, payload),
    onSuccess: (updated) => {
      toast({
        title: "Complaint updated",
        description: `Status saved as ${updated.status} and synchronized with backend.`,
        variant: "success",
      });
      setSelected(updated);
      queryClient.invalidateQueries({ queryKey: ["admin", "complaints"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Update failed",
        description: err.message,
        variant: "error",
      });
    },
  });

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (complaintsQuery.data ?? []).filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
      if (combinedSearch) {
        const ownerName =
          typeof c.owner_id === "object" ? c.owner_id?.name || "" : "";
        const plate =
          typeof c.vehicle_id === "object" ? c.vehicle_id?.license_plate || "" : "";
        const garage =
          typeof c.workshop_id === "object" ? c.workshop_id?.name || "" : "";
        const hay = `${c._id} ${c.title} ${c.description} ${c.category || ""} ${ownerName} ${plate} ${garage}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [complaintsQuery.data, statusFilter, priorityFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openDetail = (c: ComplaintRecord) => {
    setSelected(c);
    setNextStatus(c.status);
    setNotes(c.technician_notes || "");
    setEstimatedCost(
      c.estimated_cost !== undefined && c.estimated_cost !== null
        ? String(c.estimated_cost)
        : ""
    );
  };

  const handleSaveUpdate = () => {
    if (!selected) return;
    const costNum = estimatedCost.trim() ? Number(estimatedCost) : undefined;
    updateMutation.mutate({
      id: selected._id,
      payload: {
        status: nextStatus,
        technician_notes: notes,
        ...(costNum !== undefined && Number.isFinite(costNum)
          ? { estimated_cost: costNum }
          : {}),
      },
    });
  };

  const handleExport = () => {
    downloadCsv(
      `fixora-complaints-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Complaint ID",
        "Owner",
        "Vehicle Plate",
        "Category",
        "Title",
        "Priority",
        "Status",
        "Assigned Garage",
        "Address",
        "Latitude",
        "Longitude",
        "Submitted",
        "Updated",
      ],
      filtered.map((c) => {
        const owner = typeof c.owner_id === "object" ? c.owner_id : null;
        const vehicle = typeof c.vehicle_id === "object" ? c.vehicle_id : null;
        const garage = typeof c.workshop_id === "object" ? c.workshop_id : null;
        return [
          c._id,
          owner?.name || "—",
          vehicle?.license_plate || "—",
          c.category || "General",
          c.title,
          c.priority,
          c.status,
          garage?.name || "Unassigned",
          c.address || c.location || "—",
          c.latitude ?? "",
          c.longitude ?? "",
          formatDateTime(c.created_at),
          formatDateTime(c.updated_at),
        ];
      })
    );
    toast({
      title: "Complaint report exported",
      description: `Exported ${filtered.length} complaint record(s).`,
      variant: "success",
    });
  };

  if (complaintsQuery.isError) {
    return (
      <ErrorState
        description={
          complaintsQuery.error instanceof Error
            ? complaintsQuery.error.message
            : "Failed to load complaints."
        }
        onRetry={() => complaintsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Complaint Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Inspect vehicle complaints, GPS coordinates, uploaded photos, AI diagnostic suggestions, and repair status.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV Report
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
              placeholder="Search complaint ID, title, owner, vehicle plate, or garage..."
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
            {COMPLAINT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
          <Select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Priorities</option>
            <option value="Low">Low</option>
            <option value="Normal">Normal</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </Select>
        </div>
      </Card>

      {complaintsQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Complaints Found"
          description="No complaint records match the selected filters."
          icon={<AlertCircle className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Complaint</TableHead>
                <TableHead>Owner & Vehicle</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assigned Garage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((c) => {
                const owner = typeof c.owner_id === "object" ? c.owner_id : null;
                const vehicle = typeof c.vehicle_id === "object" ? c.vehicle_id : null;
                const garage = typeof c.workshop_id === "object" ? c.workshop_id : null;
                const lat = c.latitude ?? c.locationDetails?.latitude;
                const lng = c.longitude ?? c.locationDetails?.longitude;

                return (
                  <TableRow key={c._id}>
                    <TableCell className="max-w-[230px]">
                      <p className="font-semibold text-[#0F172A] truncate">
                        {c.title}
                      </p>
                      <p className="font-mono text-[11px] text-[#64748B] truncate">
                        {c._id}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium text-[#0F172A]">
                        {owner?.name || "—"}
                      </p>
                      <p className="font-mono text-[11px] text-[#64748B]">
                        {vehicle?.license_plate || "—"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{c.category || "General"}</Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.priority} />
                    </TableCell>
                    <TableCell className="text-xs">
                      {garage?.name || (
                        <span className="text-[#64748B]">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.status} />
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {lat !== undefined && lng !== undefined ? (
                        <span className="inline-flex items-center gap-1 text-[#2563EB]">
                          <MapPin className="h-3 w-3" /> GPS
                        </span>
                      ) : (
                        c.city || c.location || "—"
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDateTime(c.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDetail(c)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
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

      {/* Detailed Inspection Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || "Complaint Details"}
        description={
          selected
            ? `ID: ${selected._id} · Submitted ${formatDateTime(selected.created_at)} · Updated ${formatDateTime(selected.updated_at)}`
            : undefined
        }
        className="max-w-3xl"
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            {/* Description */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <StatusBadge status={selected.status} />
                <StatusBadge status={selected.priority} />
                <Badge variant="secondary">{selected.category || "General"}</Badge>
                {selected.booking_id ? (
                  <Badge variant="default">Booking Ref: {selected.booking_id}</Badge>
                ) : null}
              </div>
              <p className="text-sm text-[#0F172A] leading-relaxed">
                {selected.description}
              </p>
            </div>

            {/* Owner, Vehicle & Garage */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#E2E8F0] p-3">
                <p className="font-semibold text-[#64748B] uppercase">Vehicle Owner</p>
                <p className="mt-1 font-semibold text-[#0F172A]">
                  {typeof selected.owner_id === "object"
                    ? selected.owner_id?.name || "—"
                    : "—"}
                </p>
                <p className="text-[#64748B]">
                  {typeof selected.owner_id === "object"
                    ? selected.owner_id?.email || selected.owner_id?.phone || "—"
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] p-3">
                <p className="font-semibold text-[#64748B] uppercase">Vehicle</p>
                <p className="mt-1 font-semibold text-[#0F172A]">
                  {typeof selected.vehicle_id === "object"
                    ? `${selected.vehicle_id?.make} ${selected.vehicle_id?.model}`
                    : "—"}
                </p>
                <p className="font-mono text-[#64748B]">
                  {typeof selected.vehicle_id === "object"
                    ? selected.vehicle_id?.license_plate
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] p-3">
                <p className="font-semibold text-[#64748B] uppercase">Assigned Garage</p>
                <p className="mt-1 font-semibold text-[#0F172A]">
                  {typeof selected.workshop_id === "object"
                    ? selected.workshop_id?.name || "Unassigned"
                    : "Unassigned"}
                </p>
                <p className="text-[#64748B]">
                  {typeof selected.workshop_id === "object"
                    ? selected.workshop_id?.phone || ""
                    : ""}
                </p>
              </div>
            </div>

            {/* GPS & Map Preview */}
            <MapPreviewCard
              latitude={selected.latitude ?? selected.locationDetails?.latitude}
              longitude={selected.longitude ?? selected.locationDetails?.longitude}
              address={
                selected.address ||
                selected.locationDetails?.address ||
                selected.location
              }
              accuracy={
                selected.locationAccuracy ?? selected.locationDetails?.accuracy
              }
              source={selected.locationSource ?? selected.locationDetails?.source}
              emptyLabel="Older complaint without recorded GPS coordinates or street address."
            />

            {/* Image Gallery */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Complaint & Repair Photos
              </h4>
              <ImageGallery
                images={[
                  ...(selected.images || []),
                  ...(selected.image_url ? [selected.image_url] : []),
                  ...(selected.repair_images || []),
                ]}
                emptyLabel="No photos attached to this complaint."
              />
            </div>

            {/* AI Diagnostics Suggestion */}
            {selected.ai_diagnostics ? (
              <div className="rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]/60 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
                    <Cpu className="h-4 w-4" />
                    AI-Generated Diagnostic Suggestion (Not a Confirmed Mechanic Diagnosis)
                  </span>
                  <StatusBadge status={selected.ai_diagnostics.severity} />
                </div>
                <p className="text-[#0F172A]">
                  <strong>Suggested Faults:</strong>{" "}
                  {(selected.ai_diagnostics.detected_faults || []).join(", ") || "—"}
                </p>
                <p className="text-[#0F172A]">
                  <strong>Recommended Action:</strong>{" "}
                  {selected.ai_diagnostics.recommended_action || "—"}
                </p>
                <p className="text-[#64748B]">
                  Est. Cost:{" "}
                  {selected.ai_diagnostics.estimated_cost_range
                    ? `${formatINR(selected.ai_diagnostics.estimated_cost_range.min)} – ${formatINR(selected.ai_diagnostics.estimated_cost_range.max)}`
                    : "—"}{" "}
                  · Est. Time: {selected.ai_diagnostics.estimated_time || "—"}
                </p>
              </div>
            ) : null}

            {/* Admin Status Update */}
            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Update Complaint Status & Notes
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Complaint Status
                  </label>
                  <Select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as ComplaintStatus)
                    }
                    className="w-full"
                  >
                    {COMPLAINT_STATUSES.map((st) => (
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
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                    placeholder="e.g. 2500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Technician / Administrative Notes
                </label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Enter repair progress or cancellation reason..."
                />
              </div>
              <div className="flex justify-end">
                <Button
                  onClick={handleSaveUpdate}
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? "Saving..." : "Save Complaint Update"}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
