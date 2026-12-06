"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, History, Search } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Pagination } from "@/components/dashboard/pagination";
import {
  BackendGapBanner,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { downloadCsv, formatDateTime } from "@/lib/utils";

const PAGE_SIZE = 15;

export default function ActivityLogsPage() {
  const { toast } = useToast();
  const { globalSearch } = useAdminSession();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const logsQuery = useQuery({
    queryKey: ["admin", "activity-logs"],
    queryFn: ({ signal }) => adminApi.getActivityLogs(signal),
  });

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return (logsQuery.data?.events ?? []).filter((e) => {
      if (roleFilter !== "ALL" && e.actorRole !== roleFilter) return false;
      if (combinedSearch) {
        const hay = `${e.action} ${e.actorId} ${e.actorRole} ${e.target} ${e.note || ""}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [logsQuery.data, roleFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExport = () => {
    downloadCsv(
      `fixora-activity-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Timestamp", "Actor ID", "Role", "Action", "Target", "Transition", "Note"],
      filtered.map((e) => [
        formatDateTime(e.timestamp),
        e.actorId,
        e.actorRole,
        e.action,
        e.target,
        e.previousStatus || e.nextStatus
          ? `${e.previousStatus || "—"} -> ${e.nextStatus || "—"}`
          : "—",
        e.note || "—",
      ])
    );
    toast({
      title: "Audit logs exported",
      description: `Exported ${filtered.length} real audit event(s).`,
      variant: "success",
    });
  };

  if (logsQuery.isError) {
    return (
      <ErrorState
        description={
          logsQuery.error instanceof Error
            ? logsQuery.error.message
            : "Failed to load activity logs."
        }
        onRetry={() => logsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Administrative Activity Logs
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Verifiable backend audit events without fabricated historical entries.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export Audit CSV
        </Button>
      </div>

      {logsQuery.data && !logsQuery.data.auditEndpointAvailable ? (
        <BackendGapBanner
          title="Backend Audit Trail Scope (Missing GET /api/admin/activity-logs)"
          message={
            logsQuery.data.note ||
            "Currently displaying authentic audit entries from Payment.auditLogs. Centralized audit logging for user, workshop, complaint, and booking mutations requires adding AdminActivityLog on the FIXORA backend."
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
              placeholder="Search action, actor ID, target reference, or note..."
              className="pl-9"
            />
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Actor Roles</option>
            <option value="admin">admin</option>
            <option value="workshop">workshop</option>
            <option value="owner">owner</option>
            <option value="system">system</option>
          </Select>
        </div>
      </Card>

      {logsQuery.isLoading ? (
        <TableSkeleton />
      ) : paginated.length === 0 ? (
        <EmptyState
          title="No Audit Events Recorded"
          description="Real backend audit events will appear here once payment reviews or tracked mutations occur."
          icon={<History className="h-6 w-6" />}
        />
      ) : (
        <>
          <TableWrapper>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Administrator / Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target Record</TableHead>
                <TableHead>Transition</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="text-xs text-[#64748B] whitespace-nowrap">
                    {formatDateTime(e.timestamp)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">
                      {e.actorRole}
                    </Badge>
                    <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                      {e.actorId}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-[#0F172A]">
                    {e.action}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[#2563EB]">
                    {e.target}
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {e.previousStatus || e.nextStatus
                      ? `${e.previousStatus || "—"} → ${e.nextStatus || "—"}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-[#0F172A]">
                    {e.note || "—"}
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
