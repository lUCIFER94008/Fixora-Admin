"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Wrench } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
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
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";

export default function GarageServicesPage() {
  const { globalSearch } = useAdminSession();
  const [search, setSearch] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState("ALL");

  const workshopsQuery = useQuery({
    queryKey: ["admin", "workshops"],
    queryFn: ({ signal }) => adminApi.getWorkshops(signal),
  });

  const servicesCatalog = useMemo(() => {
    const map = new Map<
      string,
      {
        service: string;
        garages: Array<{ id: string; name: string; city: string; verified: boolean }>;
      }
    >();

    for (const w of workshopsQuery.data ?? []) {
      if (verifiedOnly === "VERIFIED" && !w.is_verified) continue;
      for (const rawSvc of w.services || []) {
        const svc = rawSvc.trim();
        if (!svc) continue;
        const entry = map.get(svc) || { service: svc, garages: [] };
        entry.garages.push({
          id: w._id,
          name: w.name,
          city: w.city || w.address,
          verified: w.is_verified,
        });
        map.set(svc, entry);
      }
    }

    const q = (search || globalSearch).trim().toLowerCase();
    return Array.from(map.values())
      .filter((item) =>
        q
          ? item.service.toLowerCase().includes(q) ||
            item.garages.some((g) => g.name.toLowerCase().includes(q))
          : true
      )
      .sort((a, b) => b.garages.length - a.garages.length);
  }, [workshopsQuery.data, verifiedOnly, search, globalSearch]);

  if (workshopsQuery.isError) {
    return (
      <ErrorState
        description={
          workshopsQuery.error instanceof Error
            ? workshopsQuery.error.message
            : "Failed to load garage services."
        }
        onRetry={() => workshopsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Garage Services</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Service capabilities offered across registered FIXORA workshops.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search service name or garage..."
              className="pl-9"
            />
          </div>
          <Select
            value={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.value)}
          >
            <option value="ALL">All Garages</option>
            <option value="VERIFIED">Verified Garages Only</option>
          </Select>
        </div>
      </Card>

      {workshopsQuery.isLoading ? (
        <TableSkeleton />
      ) : servicesCatalog.length === 0 ? (
        <EmptyState
          title="No Services Listed"
          description="No workshop service offerings match the current filters."
          icon={<Wrench className="h-6 w-6" />}
        />
      ) : (
        <TableWrapper>
          <TableHeader>
            <TableRow>
              <TableHead>Service Capability</TableHead>
              <TableHead>Provider Count</TableHead>
              <TableHead>Offering Garages</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {servicesCatalog.map((item) => (
              <TableRow key={item.service}>
                <TableCell className="font-semibold text-[#0F172A]">
                  {item.service}
                </TableCell>
                <TableCell>
                  <Badge variant="default">
                    {item.garages.length} workshop(s)
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {item.garages.map((g) => (
                      <Badge
                        key={g.id}
                        variant={g.verified ? "success" : "secondary"}
                      >
                        {g.name}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableWrapper>
      )}
    </div>
  );
}
