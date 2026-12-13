"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useAdminSession } from "@/providers/admin-session-provider";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPublicEnv } from "@/config/env";
import { formatDateTime } from "@/lib/utils";

export default function SettingsPage() {
  const { user, authMode, expiresAt } = useAdminSession();
  const { toast } = useToast();
  const publicEnv = getPublicEnv();

  const [compactTables, setCompactTables] = useState(false);
  const [alertSounds, setAlertSounds] = useState(true);

  const healthQuery = useQuery({
    queryKey: ["admin", "health"],
    queryFn: ({ signal }) => adminApi.getHealth(signal),
  });

  const handleTestConnection = async () => {
    const result = await healthQuery.refetch();
    if (result.data?.reachable) {
      toast({
        title: "Backend connection healthy",
        description: `Responded in ${result.data.latencyMs} ms.`,
        variant: "success",
      });
    } else {
      toast({
        title: "Backend connection issue",
        description: result.data?.error || "Unable to reach backend.",
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Platform Settings</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Read-only platform metadata, backend connectivity diagnostics, session verification, and interface preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Platform Information</CardTitle>
            <CardDescription>
              Centralized FIXORA ecosystem links and version metadata
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Portal Name</span>
              <span className="font-semibold text-[#0F172A]">FIXORA Admin</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Application Version</span>
              <Badge variant="default">v{publicEnv.NEXT_PUBLIC_APP_VERSION}</Badge>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Customer Website</span>
              <a
                href={publicEnv.NEXT_PUBLIC_CUSTOMER_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
              >
                {publicEnv.NEXT_PUBLIC_CUSTOMER_WEB_URL}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Admin Portal URL</span>
              <a
                href={publicEnv.NEXT_PUBLIC_ADMIN_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
              >
                {publicEnv.NEXT_PUBLIC_ADMIN_WEB_URL}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[#64748B]">Developer Credit</span>
              <a
                href="https://r7-online.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
              >
                Developed by R7
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Backend API Connection</CardTitle>
              <CardDescription>
                Server-proxied connection to FIXORA backend & MongoDB
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleTestConnection}
              disabled={healthQuery.isFetching}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${healthQuery.isFetching ? "animate-spin" : ""}`}
              />
              Test
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Connection State</span>
              {healthQuery.data?.reachable ? (
                <Badge variant="success">
                  <Wifi className="h-3 w-3" /> Connected
                </Badge>
              ) : (
                <Badge variant="danger">
                  <WifiOff className="h-3 w-3" /> Offline
                </Badge>
              )}
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Configured Endpoint</span>
              <span className="font-mono text-[#0F172A]">
                {healthQuery.data?.baseUrl || publicEnv.NEXT_PUBLIC_CUSTOMER_WEB_URL}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Measured Latency</span>
              <span className="font-mono font-semibold text-[#0F172A]">
                {healthQuery.data?.latencyMs !== undefined
                  ? `${healthQuery.data.latencyMs} ms`
                  : "—"}
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-[#F8FAFC] p-3 text-[#64748B] border border-[#E2E8F0]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
              <span>
                Production backend URLs and secrets are managed strictly through
                server environment variables and cannot be modified from the
                browser.
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              Verified Administrator Session
            </CardTitle>
            <CardDescription>
              Passwordless server-validated session information
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Administrator Name</span>
              <span className="font-semibold text-[#0F172A]">{user.name}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Administrator Email</span>
              <span className="font-mono text-[#0F172A]">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Authorization Mode</span>
              <Badge variant="default">{authMode}</Badge>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Session Expiry</span>
              <span className="text-[#0F172A]">
                {expiresAt ? formatDateTime(expiresAt) : "Active"}
              </span>
            </div>
            {healthQuery.data?.envSummary ? (
              <>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Session Cookie Key</span>
                  <Badge
                    variant={
                      healthQuery.data.envSummary.sessionSecretValid
                        ? "success"
                        : "danger"
                    }
                  >
                    {healthQuery.data.envSummary.sessionSecretValid
                      ? "Validated (>=32 chars)"
                      : "Missing / Invalid"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Vercel Passport IDs</span>
                  <span className="font-mono text-[11px] text-[#0F172A]">
                    {healthQuery.data.envSummary.vercelPassportOwnerConfigured &&
                    healthQuery.data.envSummary.vercelPassportProjectConfigured
                      ? `${healthQuery.data.envSummary.vercelPassportOwnerId} / ${healthQuery.data.envSummary.vercelPassportProjectId}`
                      : "Not Configured"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#64748B]">Dev Exchange Mode</span>
                  <Badge
                    variant={
                      healthQuery.data.envSummary.devAuthEnabled
                        ? "warning"
                        : "secondary"
                    }
                  >
                    {healthQuery.data.envSummary.devAuthEnabled
                      ? "Enabled (Local Only)"
                      : "Disabled"}
                  </Badge>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Interface & Notification Preferences</CardTitle>
            <CardDescription>
              Local console display preferences (stored in browser UI state)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3">
              <div>
                <p className="font-semibold text-[#0F172A]">Appearance Theme</p>
                <p className="text-[#64748B]">
                  Clean Minimal Light (#F8FAFC / #FFFFFF / #2563EB)
                </p>
              </div>
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" /> Active
              </Badge>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Compact Data Table Density
                </p>
                <p className="text-[#64748B]">
                  Prefer tighter row spacing for high-volume queues
                </p>
              </div>
              <input
                type="checkbox"
                checked={compactTables}
                onChange={(e) => {
                  setCompactTables(e.target.checked);
                  toast({ title: "Display preference updated", variant: "info" });
                }}
                className="h-4 w-4 rounded border-[#E2E8F0]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-3 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Toast Alerts for Payment Approvals
                </p>
                <p className="text-[#64748B]">
                  Show confirmation notifications after mutation responses
                </p>
              </div>
              <input
                type="checkbox"
                checked={alertSounds}
                onChange={(e) => {
                  setAlertSounds(e.target.checked);
                  toast({ title: "Notification preference updated", variant: "info" });
                }}
                className="h-4 w-4 rounded border-[#E2E8F0]"
              />
            </label>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
