import React from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  tone = "default",
  loading = false,
}: {
  title: string;
  value: string | number | null | undefined;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
  loading?: boolean;
}) {
  if (loading) {
    return (
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
        <Skeleton className="h-7 w-20" />
        <Skeleton className="h-3 w-36" />
      </Card>
    );
  }

  const isUnavailable = value === null || value === undefined;
  const iconColors: Record<typeof tone, string> = {
    default: "bg-slate-100 text-[#0F172A]",
    primary: "bg-[#EFF6FF] text-[#2563EB]",
    success: "bg-emerald-50 text-[#16A34A]",
    warning: "bg-amber-50 text-[#F59E0B]",
    danger: "bg-red-50 text-[#DC2626]",
  };

  return (
    <Card className="p-5 transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[#64748B] truncate">
            {title}
          </p>
          <p
            className={cn(
              "mt-2 text-2xl font-bold tracking-tight",
              isUnavailable ? "text-base font-medium text-[#64748B]" : "text-[#0F172A]"
            )}
          >
            {isUnavailable ? "Data Unavailable" : value}
          </p>
        </div>
        {icon ? (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              iconColors[tone]
            )}
          >
            {icon}
          </div>
        ) : null}
      </div>
      {subtitle ? (
        <p className="mt-2 text-xs text-[#64748B] truncate">{subtitle}</p>
      ) : null}
    </Card>
  );
}
