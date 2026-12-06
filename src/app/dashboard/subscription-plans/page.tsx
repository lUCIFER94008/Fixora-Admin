"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Edit3, Layers, Lock } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatINR } from "@/lib/utils";
import type { SubscriptionPlanRecord } from "@/types/fixora";

function formatLimit(val: number): string {
  if (val === -1 || val >= 99999) return "Unlimited";
  return String(val);
}

export default function SubscriptionPlansPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [roleTab, setRoleTab] = useState<"all" | "owner" | "workshop">("all");
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanRecord | null>(
    null
  );
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const plansQuery = useQuery({
    queryKey: ["admin", "plans"],
    queryFn: ({ signal }) => adminApi.getPlans(signal),
  });

  const subsQuery = useQuery({
    queryKey: ["admin", "subscriptions"],
    queryFn: ({ signal }) => adminApi.getSubscriptions({}, signal),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<SubscriptionPlanRecord>;
    }) => adminApi.updatePlan(id, payload),
    onSuccess: (res) => {
      toast({
        title: "Plan updated",
        description: res.note || "Subscription plan configuration saved.",
        variant: "success",
      });
      setEditingPlan(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "plans"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Plan update blocked",
        description: err.message,
        variant: "error",
      });
    },
  });

  const subscriberCountByPlan = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of subsQuery.data?.subscriptions ?? []) {
      if (s.subscriptionStatus === "ACTIVE") {
        map.set(s.planId, (map.get(s.planId) || 0) + 1);
      }
    }
    return map;
  }, [subsQuery.data]);

  const plans = useMemo(() => {
    const list = plansQuery.data?.plans ?? [];
    if (roleTab === "all") return list;
    return list.filter((p) => (p.userRole || p.role) === roleTab);
  }, [plansQuery.data, roleTab]);

  if (plansQuery.isError) {
    return (
      <ErrorState
        description={
          plansQuery.error instanceof Error
            ? plansQuery.error.message
            : "Failed to load subscription plans."
        }
        onRetry={() => plansQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Subscription Plans
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Live FIXORA vehicle owner and garage plans retrieved from the centralized backend.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              { id: "all", label: "All Plans" },
              { id: "owner", label: "Vehicle Owners" },
              { id: "workshop", label: "Garage Owners" },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              variant={roleTab === tab.id ? "default" : "outline"}
              onClick={() => setRoleTab(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {plansQuery.isLoading ? (
        <TableSkeleton />
      ) : plans.length === 0 ? (
        <EmptyState
          title="No Subscription Plans"
          description="No plans returned by the FIXORA backend."
          icon={<Layers className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {plans.map((p) => {
            const isFreeProtected = p.planId === "owner_free";
            const activeCount = subscriberCountByPlan.get(p.planId) || 0;
            const role = p.userRole || p.role;

            return (
              <Card key={p.planId} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle>{p.name}</CardTitle>
                        {p.isRecommended || p.isPopular ? (
                          <Badge variant="default">Recommended</Badge>
                        ) : null}
                      </div>
                      <CardDescription className="mt-1">
                        {role === "owner" ? "Vehicle Owner Plan" : "Garage Owner Plan"} ·{" "}
                        <span className="font-mono">{p.planId}</span>
                      </CardDescription>
                    </div>
                    <Badge variant={p.isActive ? "success" : "secondary"}>
                      {p.isActive ? "Active" : "Disabled"}
                    </Badge>
                  </div>

                  <div className="pt-3 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-[#0F172A]">
                      {formatINR(p.amount)}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      /{p.billingCycle === "free" ? "forever" : p.billingCycle}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 flex flex-col justify-between space-y-4 text-xs">
                  <div className="space-y-4">
                    <p className="text-[#64748B]">{p.description}</p>

                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div>
                        <p className="text-[#64748B]">Vehicle Allowance</p>
                        <p className="font-semibold text-[#0F172A]">
                          {formatLimit(p.vehicleLimit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Complaint Allowance</p>
                        <p className="font-semibold text-[#0F172A]">
                          {formatLimit(p.complaintLimit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">AI Diagnostic Scans</p>
                        <p className="font-semibold text-[#0F172A]">
                          {formatLimit(p.aiUsageLimit)}
                          {p.aiUsageLimit > 0 ? "/mo" : ""}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#64748B]">Active Subscribers</p>
                        <p className="font-semibold text-[#2563EB]">{activeCount}</p>
                      </div>
                    </div>

                    <ul className="space-y-1.5">
                      {(p.features || []).map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-[#0F172A]">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between">
                    {isFreeProtected ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                        <Lock className="h-3.5 w-3.5 text-[#2563EB]" />
                        Baseline Free Plan Locked (₹0, 1 vehicle, 3 complaints, 5 AI/mo)
                      </span>
                    ) : (
                      <>
                        <span className="text-[11px] text-[#64748B]">
                          Pricing locked to backend entitlement rules
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingPlan(p);
                            setDescription(p.description);
                            setIsActive(p.isActive);
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Manage
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!editingPlan}
        onClose={() => setEditingPlan(null)}
        title={editingPlan ? `Manage ${editingPlan.name}` : "Manage Plan"}
        description="Updates only affect plan metadata/availability; existing subscriptions preserve their purchase terms."
        className="max-w-md"
      >
        {editingPlan ? (
          <div className="space-y-4 text-sm">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Plan ID (Immutable)
              </label>
              <Input value={editingPlan.planId} disabled />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Description
              </label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-[#E2E8F0]"
              />
              Plan Active for New Purchases
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditingPlan(null)}>
                Cancel
              </Button>
              <Button
                disabled={updateMutation.isPending}
                onClick={() =>
                  updateMutation.mutate({
                    id: editingPlan.planId,
                    payload: { description, isActive },
                  })
                }
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
