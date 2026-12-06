"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cpu, Download, Info, Search } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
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
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDateTime, formatINR, sanitizeId } from "@/lib/utils";

const PAGE_SIZE = 10;

export default function AIDiagnosticsPage() {
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const records = useMemo(() => {
    const subsByOwner = new Map<string, string>();
    for (const s of overviewQuery.data?.subscriptions ?? []) {
      if (s.subscriptionStatus === "ACTIVE") {
        subsByOwner.set(s.userId, s.planName);
      }
    }

    return (overviewQuery.data?.complaints ?? [])
      .filter((c) => Boolean(c.ai_diagnostics))
      .map((c) => {
        const ownerId = sanitizeId(c.owner_id);
        const ownerName =
          typeof c.owner_id === "object" ? c.owner_id?.name || "—" : "—";
        const vehicleLabel =
          typeof c.vehicle_id === "object"
            ? `${c.vehicle_id?.make} ${c.vehicle_id?.model} (${c.vehicle_id?.license_plate})`
            : "—";
        return {
          id: `AI-${c._id.slice(-8).toUpperCase()}`,
          complaintId: c._id,
          ownerName,
          planName: subsByOwner.get(ownerId) || "Free",
          vehicleLabel,
          symptoms: c.description,
          category: c.ai_diagnostics?.category || c.category || "General",
          faults: c.ai_diagnostics?.detected_faults || [],
          recommendedAction: c.ai_diagnostics?.recommended_action || "—",
          severity: c.ai_diagnostics?.severity || "Medium",
          confidence: c.ai_diagnostics?.confidence_score,
          estimatedMin: c.ai_diagnostics?.estimated_cost_range?.min,
          estimatedMax: c.ai_diagnostics?.estimated_cost_range?.max,
          complaintStatus: c.status,
          date: c.created_at,
        };
      });
  }, [overviewQuery.data]);

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (severityFilter !== "ALL" && r.severity !== severityFilter) return false;
      if (combinedSearch) {
        const hay = `${r.id} ${r.complaintId} ${r.ownerName} ${r.vehicleLabel} ${r.symptoms} ${r.faults.join(" ")} ${r.category}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [records, severityFilter, combinedSearch]);

  const usageByPlan = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(r.planName, (map.get(r.planName) || 0) + 1);
    }
    return Array.from(map.entries()).map(([plan, count]) => ({ plan, count }));
  }, [records]);

  const severityChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      map.set(r.severity, (map.get(r.severity) || 0) + 1);
    }
    return Array.from(map.entries()).map(([severity, count]) => ({
      severity,
      count,
    }));
  }, [records]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExport = () => {
    downloadCsv(
      `fixora-ai-diagnostics-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Diagnostic ID",
        "Complaint ID",
        "Owner",
        "Plan",
        "Vehicle",
        "Category",
        "AI Suggested Issue",
        "AI Recommendation",
        "Severity",
        "Date",
      ],
      filtered.map((r) => [
        r.id,
        r.complaintId,
        r.ownerName,
        r.planName,
        r.vehicleLabel,
        r.category,
        r.faults.join("; "),
        r.recommendedAction,
        r.severity,
        formatDateTime(r.date),
      ])
    );
    toast({
      title: "AI diagnostics exported",
      description: `Exported ${filtered.length} diagnostic suggestion(s).`,
      variant: "success",
    });
  };

  if (overviewQuery.isError) {
    return (
      <ErrorState
        description={
          overviewQuery.error instanceof Error
            ? overviewQuery.error.message
            : "Failed to load AI diagnostic records."
        }
        onRetry={() => overviewQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">AI Diagnostics</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Monitor automated AI diagnostic suggestions, severity trends, and plan-level usage.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export Report
        </Button>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF] p-4 text-xs text-[#1D4ED8]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">
            AI Suggestions vs. Confirmed Mechanic Diagnoses
          </p>
          <p className="mt-0.5">
            Results below are preliminary AI-generated fault predictions attached to
            complaints. Final confirmed repair diagnoses remain the responsibility of
            the assigned verified workshop mechanic.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>AI Usage by Subscription Plan</CardTitle>
            <CardDescription>Diagnostic scans mapped to subscriber plan tier</CardDescription>
          </CardHeader>
          <CardContent className="h-60">
            {usageByPlan.length === 0 ? (
              <EmptyState
                title="No Usage Data"
                description="No AI diagnostics recorded yet."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usageByPlan}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="plan" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Scans" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Diagnostic Severity Breakdown</CardTitle>
            <CardDescription>Distribution across Low, Medium, High, Critical</CardDescription>
          </CardHeader>
          <CardContent className="h-60">
            {severityChart.length === 0 ? (
              <EmptyState
                title="No Severity Data"
                description="No AI diagnostics recorded yet."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severityChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="severity" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Diagnostics" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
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
              placeholder="Search diagnostic ID, symptoms, suggested faults, owner, or plate..."
              className="pl-9"
            />
          </div>
          <Select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Severities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </Select>
        </div>
      </Card>

      {overviewQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No AI Diagnostics Found"
          description="No AI diagnostic records match the active filter."
          icon={<Cpu className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Diagnostic ID</TableHead>
                <TableHead>Owner & Plan</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Reported Symptoms</TableHead>
                <TableHead>AI Suggested Issue</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((r) => (
                <TableRow key={r.complaintId}>
                  <TableCell>
                    <p className="font-mono text-xs font-semibold text-[#0F172A]">
                      {r.id}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      Complaint: {r.complaintId.slice(-6)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-[#0F172A]">{r.ownerName}</p>
                    <Badge variant="secondary" className="mt-0.5">
                      {r.planName}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{r.vehicleLabel}</TableCell>
                  <TableCell className="max-w-[220px] text-xs text-[#64748B]">
                    <p className="line-clamp-2">{r.symptoms}</p>
                  </TableCell>
                  <TableCell className="max-w-[240px] text-xs">
                    <p className="font-medium text-[#0F172A]">
                      {r.faults.join(", ") || r.category}
                    </p>
                    <p className="text-[#64748B] line-clamp-2">
                      AI Suggestion: {r.recommendedAction}
                    </p>
                    {r.estimatedMin !== undefined && r.estimatedMax !== undefined ? (
                      <p className="mt-0.5 text-[11px] text-[#2563EB]">
                        Est. {formatINR(r.estimatedMin)} – {formatINR(r.estimatedMax)}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.severity} />
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatDateTime(r.date)}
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
    </div>
  );
}
