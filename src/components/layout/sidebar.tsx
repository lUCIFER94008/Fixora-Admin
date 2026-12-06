"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  Car,
  CheckSquare,
  Cpu,
  CreditCard,
  FileText,
  History,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Siren,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { SIDEBAR_NAVIGATION, type NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Building2,
  ShieldCheck,
  Car,
  AlertCircle,
  Cpu,
  CalendarCheck,
  Wrench,
  Layers,
  CreditCard,
  IndianRupee,
  CheckSquare,
  FileText,
  Bell,
  BarChart3,
  Siren,
  History,
  Settings,
};

export interface SidebarCounts {
  pendingPayments?: number | null;
  pendingVerifications?: number | null;
  pendingComplaints?: number | null;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  counts,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts?: SidebarCounts;
}) {
  const pathname = usePathname();

  const renderBadge = (item: NavItem) => {
    if (!item.badgeKey || !counts) return null;
    const val = counts[item.badgeKey];
    if (typeof val !== "number" || val <= 0) return null;
    return (
      <span className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
        {val > 99 ? "99+" : val}
      </span>
    );
  };

  const navContent = (isDrawer: boolean) => (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-[#E2E8F0] px-4",
          collapsed && !isDrawer ? "justify-center px-2" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white font-bold text-sm shadow-sm">
            FX
          </div>
          {!collapsed || isDrawer ? (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-[#0F172A] truncate">
                FIXORA Admin
              </p>
              <p className="text-[11px] text-[#64748B] truncate">
                Super Admin Console
              </p>
            </div>
          ) : null}
        </Link>
        {isDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {SIDEBAR_NAVIGATION.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed || isDrawer ? (
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {group.label}
              </p>
            ) : (
              <div className="mx-2 my-1 border-t border-[#E2E8F0]" />
            )}

            {group.items.map((item) => {
              const Icon = ICON_MAP[item.icon] || LayoutDashboard;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMobile}
                  title={collapsed && !isDrawer ? item.title : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    collapsed && !isDrawer && "justify-center px-2",
                    isActive
                      ? "bg-[#EFF6FF] text-[#2563EB]"
                      : "text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-[#2563EB]"
                        : "text-[#64748B] group-hover:text-[#0F172A]"
                    )}
                  />
                  {!collapsed || isDrawer ? (
                    <>
                      <span className="truncate">{item.title}</span>
                      {renderBadge(item)}
                    </>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          "no-print hidden lg:block shrink-0 transition-all duration-200",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            {navContent(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
