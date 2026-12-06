"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, MapPin, ShieldCheck, XCircle } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/dashboard/state-views";
import { formatDate, getGoogleMapsUrl } from "@/lib/utils";
import type { WorkshopRecord } from "@/types/fixora";

export default function GarageVerificationPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [confirmItem, setConfirmItem] = useState<{
    garage: WorkshopRecord;
    decision: "APPROVE" | "REJECT";
  } | null>(null);

  const workshopsQuery = useQuery({
    queryKey: ["admin", "workshops"],
    queryFn: ({ signal }) => adminApi.getWorkshops(signal),
  });

  const mutation = useMutation({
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
        title: "Verification decision recorded",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "workshops"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      setConfirmItem(null);
    },
    onError: (err: Error) => {
      toast({
        title: "Verification failed",
        description: err.message,
        variant: "error",
      });
      setConfirmItem(null);
    },
  });

  const pending = useMemo(
    () => (workshopsQuery.data ?? []).filter((w) => !w.is_verified),
    [workshopsQuery.data]
  );

  const verified = useMemo(
    () => (workshopsQuery.data ?? []).filter((w) => w.is_verified),
    [workshopsQuery.data]
  );

  if (workshopsQuery.isError) {
    return (
      <ErrorState
        description={
          workshopsQuery.error instanceof Error
            ? workshopsQuery.error.message
            : "Failed to load verification queue."
        }
        onRetry={() => workshopsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Garage Verification</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Review pending workshop credentials, GST numbers, and certifications before granting verified listing status.
        </p>
      </div>

      {workshopsQuery.isLoading ? (
        <TableSkeleton />
      ) : pending.length === 0 ? (
        <EmptyState
          title="All Garages Verified"
          description="There are currently no unverified workshops awaiting administrative approval."
          icon={<ShieldCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pending.map((w) => {
            const owner = typeof w.owner_id === "object" ? w.owner_id : null;
            const mapsUrl = getGoogleMapsUrl(w.latitude, w.longitude, w.address);

            return (
              <Card key={w._id}>
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle>{w.name}</CardTitle>
                    <CardDescription>
                      Owner: {owner?.name || "—"} ({owner?.email || w.phone})
                    </CardDescription>
                  </div>
                  <StatusBadge status="Unverified" />
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                    <div>
                      <p className="text-[#64748B]">GST Number</p>
                      <p className="font-mono font-semibold text-[#0F172A]">
                        {w.gst_number || "Not submitted"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Registered</p>
                      <p className="font-medium text-[#0F172A]">
                        {formatDate(w.created_at)}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[#64748B]">Address</p>
                      <p className="text-[#0F172A]">{w.address}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[#64748B]">Certifications</p>
                      <p className="text-[#0F172A]">
                        {w.certifications?.length
                          ? w.certifications.join(", ")
                          : "No certifications listed"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(w.services || []).map((svc) => (
                      <Badge key={svc} variant="secondary">
                        {svc}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    {mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Inspect Map
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[#64748B]">No GPS recorded</span>
                    )}

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          setConfirmItem({ garage: w, decision: "REJECT" })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() =>
                          setConfirmItem({ garage: w, decision: "APPROVE" })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Verification
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {verified.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Recently Verified Workshops ({verified.length})</CardTitle>
            <CardDescription>Active verified garages on FIXORA</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {verified.slice(0, 8).map((w) => (
              <div
                key={w._id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-[#0F172A]">{w.name}</p>
                  <p className="text-xs text-[#64748B]">
                    {w.city || w.address} · GST: {w.gst_number || "—"}
                  </p>
                </div>
                <StatusBadge status="Verified" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={!!confirmItem}
        onClose={() => setConfirmItem(null)}
        onConfirm={async (reason) => {
          if (!confirmItem) return;
          await mutation.mutateAsync({
            id: confirmItem.garage._id,
            decision: confirmItem.decision,
            reason,
          });
        }}
        title={
          confirmItem?.decision === "APPROVE"
            ? "Approve Workshop Verification"
            : "Reject Workshop Verification"
        }
        description={
          confirmItem
            ? `${confirmItem.decision === "APPROVE" ? "Verify" : "Reject"} ${confirmItem.garage.name}?`
            : ""
        }
        confirmLabel={
          confirmItem?.decision === "APPROVE" ? "Approve" : "Reject"
        }
        variant={confirmItem?.decision === "APPROVE" ? "success" : "destructive"}
        requireReason={confirmItem?.decision === "REJECT"}
        loading={mutation.isPending}
      />
    </div>
  );
}
