"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Car, Eye, Search } from "lucide-react";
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
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Pagination } from "@/components/dashboard/pagination";
import {
  BackendGapBanner,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDate, sanitizeId } from "@/lib/utils";
import type { VehicleRecord } from "@/types/fixora";

const PAGE_SIZE = 12;

export default function VehiclesPage() {
  const { globalSearch } = useAdminSession();
  const [search, setSearch] = useState("");
  const [fuelFilter, setFuelFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleRecord | null>(null);

  const vehiclesQuery = useQuery({
    queryKey: ["admin", "vehicles"],
    queryFn: ({ signal }) => adminApi.getVehicles(signal),
  });

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (vehiclesQuery.data?.vehicles ?? []).filter((v) => {
      if (fuelFilter !== "ALL" && v.fuel_type !== fuelFilter) return false;
      if (combinedSearch) {
        const ownerName =
          typeof v.owner_id === "object" ? v.owner_id?.name || "" : "";
        const hay = `${v.license_plate} ${v.make} ${v.model} ${v.year} ${ownerName} ${v.fuel_type}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [vehiclesQuery.data, fuelFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const selectedHistory = useMemo(() => {
    if (!selectedVehicle) return null;
    const complaints = (overviewQuery.data?.complaints ?? []).filter(
      (c) => sanitizeId(c.vehicle_id) === selectedVehicle._id
    );
    const bookings = (overviewQuery.data?.bookings ?? []).filter(
      (b) => b.vehicleId === selectedVehicle._id
    );
    const diagnostics = complaints.filter((c) => Boolean(c.ai_diagnostics));
    return { complaints, bookings, diagnostics };
  }, [selectedVehicle, overviewQuery.data]);

  if (vehiclesQuery.isError) {
    return (
      <ErrorState
        description={
          vehiclesQuery.error instanceof Error
            ? vehiclesQuery.error.message
            : "Failed to load vehicles."
        }
        onRetry={() => vehiclesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Registered Vehicles</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Search vehicles by registration plate, fuel type, owner, and inspect complaint/repair/AI diagnostic history.
        </p>
      </div>

      {vehiclesQuery.data && !vehiclesQuery.data.vehiclesEndpointAvailable ? (
        <BackendGapBanner
          title="Aggregated Fleet View (Missing Dedicated GET /api/admin/vehicles Endpoint)"
          message={
            vehiclesQuery.data.note ||
            "FIXORA backend GET /api/vehicles is owner-scoped. Vehicles shown here are real vehicles extracted from complaints and repair bookings."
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
              placeholder="Search by registration number, manufacturer, model, or owner..."
              className="pl-9"
            />
          </div>
          <Select
            value={fuelFilter}
            onChange={(e) => {
              setFuelFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Fuel Types</option>
            <option value="Petrol">Petrol</option>
            <option value="Diesel">Diesel</option>
            <option value="Electric">Electric</option>
            <option value="Hybrid">Hybrid</option>
          </Select>
        </div>
      </Card>

      {vehiclesQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Vehicles Found"
          description="No registered vehicles match your active filter criteria."
          icon={<Car className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Registration #</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Fuel Type</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Mileage</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((v) => {
                const owner = typeof v.owner_id === "object" ? v.owner_id : null;
                return (
                  <TableRow key={v._id}>
                    <TableCell className="font-mono font-semibold text-[#0F172A]">
                      {v.license_plate || "—"}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">
                        {v.make} {v.model}
                      </p>
                      <p className="text-[11px] text-[#64748B] font-mono">{v._id}</p>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium text-[#0F172A]">
                        {owner?.name || "—"}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {owner?.email || owner?.phone || ""}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={v.fuel_type} />
                    </TableCell>
                    <TableCell>{v.year || "—"}</TableCell>
                    <TableCell>
                      {v.mileage ? `${v.mileage.toLocaleString("en-IN")} km` : "—"}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDate(v.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedVehicle(v)}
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

      <Modal
        open={!!selectedVehicle}
        onClose={() => setSelectedVehicle(null)}
        title={
          selectedVehicle
            ? `${selectedVehicle.make} ${selectedVehicle.model} (${selectedVehicle.license_plate})`
            : "Vehicle Details"
        }
        description={selectedVehicle ? `Vehicle ID: ${selectedVehicle._id}` : undefined}
      >
        {selectedVehicle && selectedHistory ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <p className="text-[#64748B]">Manufacturer</p>
                <p className="font-semibold">{selectedVehicle.make}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Model</p>
                <p className="font-semibold">{selectedVehicle.model}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Fuel Type</p>
                <p className="font-semibold">{selectedVehicle.fuel_type}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Year</p>
                <p className="font-semibold">{selectedVehicle.year || "—"}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                Complaint History ({selectedHistory.complaints.length})
              </h4>
              {selectedHistory.complaints.length === 0 ? (
                <p className="text-xs text-[#64748B]">No complaints logged for this vehicle.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedHistory.complaints.map((c) => (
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
                Repair History ({selectedHistory.bookings.length})
              </h4>
              {selectedHistory.bookings.length === 0 ? (
                <p className="text-xs text-[#64748B]">No repair bookings for this vehicle.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedHistory.bookings.map((b) => (
                    <div
                      key={b._id}
                      className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span>
                        {b.bookingId} · {b.workshopName} ({b.preferredDate})
                      </span>
                      <StatusBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                AI Diagnostic History ({selectedHistory.diagnostics.length})
              </h4>
              {selectedHistory.diagnostics.length === 0 ? (
                <p className="text-xs text-[#64748B]">No AI diagnostics recorded.</p>
              ) : (
                <div className="space-y-2">
                  {selectedHistory.diagnostics.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#EFF6FF]/40 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">
                          {c.ai_diagnostics?.category || c.category}
                        </span>
                        <StatusBadge status={c.ai_diagnostics?.severity} />
                      </div>
                      <p className="mt-1 text-[#64748B]">
                        {c.ai_diagnostics?.recommended_action}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
