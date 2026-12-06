"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { AdminSessionProvider } from "@/providers/admin-session-provider";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ErrorBoundary } from "@/components/dashboard/state-views";
import type { AdminUserProfile } from "@/types/fixora";

export function DashboardShell({
  user,
  authMode,
  expiresAt,
  shouldPersistSession,
  children,
}: {
  user: AdminUserProfile;
  authMode: "dev_exchange" | "vercel_passport" | "cookie" | "unauthenticated";
  expiresAt?: string;
  shouldPersistSession: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Ensure HttpOnly session cookie is persisted on initial direct-entry exchange
  useEffect(() => {
    if (!shouldPersistSession) return;
    fetch("/api/admin/session", { credentials: "same-origin" }).catch(() => {});
  }, [shouldPersistSession]);

  const healthQuery = useQuery({
    queryKey: ["admin", "health"],
    queryFn: ({ signal }) => adminApi.getHealth(signal),
    refetchInterval: 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
    staleTime: 30_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: ({ signal }) => adminApi.getNotifications(signal),
    staleTime: 45_000,
  });

  const unreadCount =
    notificationsQuery.data?.notifications?.filter((n) => !n.read).length ?? 0;

  const pendingComplaints =
    overviewQuery.data?.complaints?.filter((c) => c.status === "Pending").length ??
    null;

  return (
    <AdminSessionProvider user={user} authMode={authMode} expiresAt={expiresAt}>
      <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          counts={{
            pendingPayments: overviewQuery.data?.counts?.pendingPaymentApprovals,
            pendingVerifications:
              overviewQuery.data?.counts?.pendingVerificationsCount,
            pendingComplaints,
          }}
        />

        <div className="flex flex-1 flex-col min-w-0">
          <Header
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
            onOpenMobile={() => setMobileOpen(true)}
            backendReachable={healthQuery.data?.reachable ?? true}
            unreadNotifications={unreadCount}
          />

          <main className="flex-1 p-4 lg:p-6">
            <div className="mx-auto w-full max-w-[1440px]">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>

          <Footer />
        </div>
      </div>
    </AdminSessionProvider>
  );
}
