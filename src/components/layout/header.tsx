"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import { getRouteMeta } from "@/config/navigation";
import { useAdminSession } from "@/providers/admin-session-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/providers/toast-provider";
import { cn } from "@/lib/utils";

export function Header({
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  backendReachable,
  unreadNotifications = 0,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  backendReachable: boolean;
  unreadNotifications?: number;
}) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user, authMode, globalSearch, setGlobalSearch } = useAdminSession();
  const [refreshing, setRefreshing] = React.useState(false);

  const meta = getRouteMeta(pathname);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
      toast({
        title: "Dashboard synchronized",
        description: "Live backend queries refreshed.",
        variant: "success",
      });
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile drawer button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobile}
          className="lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Desktop collapse button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>

        {/* Breadcrumb navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <Link
            href="/dashboard"
            className="hidden sm:inline font-medium text-[#64748B] hover:text-[#2563EB]"
          >
            FIXORA
          </Link>
          <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-[#64748B] shrink-0" />
          <span className="hidden md:inline font-medium text-[#64748B] truncate">
            {meta.section}
          </span>
          <ChevronRight className="hidden md:inline h-3.5 w-3.5 text-[#64748B] shrink-0" />
          <span className="font-semibold text-[#0F172A] truncate">
            {meta.title}
          </span>
        </nav>
      </div>

      {/* Global search */}
      <div className="hidden md:flex flex-1 max-w-sm items-center relative">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B]" />
        <Input
          value={globalSearch}
          onChange={(e) => setGlobalSearch(e.target.value)}
          placeholder="Search current view (ID, name, plate, email)..."
          aria-label="Global search"
          className="pl-9 bg-[#F8FAFC]"
        />
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          title={
            backendReachable
              ? "Connected to FIXORA Backend API"
              : "FIXORA Backend API unreachable"
          }
          className={cn(
            "hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            backendReachable
              ? "border-[#16A34A]/20 bg-emerald-50 text-[#16A34A]"
              : "border-[#DC2626]/20 bg-red-50 text-[#DC2626]"
          )}
        >
          {backendReachable ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span>{backendReachable ? "Connected" : "Offline"}</span>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={handleRefresh}
          aria-label="Refresh backend data"
          title="Refresh data"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>

        <Link
          href="/dashboard/notifications"
          aria-label="Notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#EFF6FF]"
        >
          <Bell className="h-4 w-4" />
          {unreadNotifications > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white">
              {unreadNotifications > 9 ? "9+" : unreadNotifications}
            </span>
          ) : null}
        </Link>

        {/* Verified Administrator Identity */}
        <Link
          href="/dashboard/settings"
          className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 hover:bg-[#EFF6FF] transition-colors"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB] text-white text-xs font-bold">
            {(user.name || "A").slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden xl:block text-left leading-tight">
            <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
              {user.name}
              <ShieldCheck className="h-3 w-3 text-[#16A34A]" />
            </p>
            <p className="text-[10px] text-[#64748B]">
              {authMode === "dev_exchange" ? "Dev Admin" : "Verified Admin"}
            </p>
          </div>
        </Link>
      </div>
    </header>
  );
}
