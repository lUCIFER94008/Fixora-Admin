"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CalendarCheck,
  Car,
  CheckCircle2,
  CheckSquare,
  Clock,
  CreditCard,
  IndianRupee,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { adminApi } from "@/services/admin-api";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  BackendGapBanner,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/dashboard/state-views";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate, formatINR, isWithinDateRange } from "@/lib/utils";

type DatePreset = "today" | "7d" | "30d" | "all" | "custom";

const CHART_COLORS = [
  "#2563EB",
  "#16A34A",
  "#F59E0B",
  "#DC2626",
  "#6366F1",
  "#0EA5E9",
  "#10B981",
  "#64748B",
];

function getPresetRange(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString().slice(0, 10);
  if (preset === "today") {
    return { from: to, to };
  }
  if (preset === "7d") {
    const start = new Date(now.getTime() - 6 * 86_400_000);
    return { from: start.toISOString().slice(0, 10), to };
  }
  if (preset === "30d") {
    const start = new Date(now.getTime() - 29 * 86_400_000);
    return { from: start.toISOString().slice(0, 10), to };
  }
  return { from: "", to: "" };
}

function monthKey(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function dayKey(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export default function DashboardOverviewPage() {
  const [preset, setPreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const range = useMemo(() => {
    if (preset === "custom") {
      return { from: customFrom, to: customTo };
    }
    return getPresetRange(preset);
  }, [preset, customFrom, customTo]);

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: ({ signal }) => adminApi.getOverview(signal),
  });

  const healthQuery = useQuery({
    queryKey: ["admin", "health"],
    queryFn: ({ signal }) => adminApi.getHealth(signal),
  });

  const data = overviewQuery.data;

  const filtered = useMemo(() => {
    const complaints =
      data?.complaints?.filter((c) =>
        isWithinDateRange(c.created_at, range.from, range.to)
      ) ?? null;

    const bookings =
      data?.bookings?.filter((b) =>
        isWithinDateRange(b.createdAt || b.bookingDate, range.from, range.to)
      ) ?? null;

    const workshops =
      data?.workshops?.filter((w) =>
        isWithinDateRange(w.created_at, range.from, range.to)
      ) ?? null;

    const subscriptions =
      data?.subscriptions?.filter((s) =>
        isWithinDateRange(s.createdAt || s.startDate, range.from, range.to)
      ) ?? null;

    const payments =
      data?.payments?.filter((p) =>
        isWithinDateRange(p.createdAt, range.from, range.to)
      ) ?? null;

    return { complaints, bookings, workshops, subscriptions, payments };
  }, [data, range]);

  const metrics = useMemo(() => {
    const complaints = filtered.complaints;
    const bookings = filtered.bookings;
    const workshops = filtered.workshops;
    const subscriptions = filtered.subscriptions;
    const payments = filtered.payments;

    const pendingComplaints = complaints
      ? complaints.filter((c) => c.status === "Pending").length
      : null;
    const resolvedComplaints = complaints
      ? complaints.filter(
          (c) => c.status === "Completed" || c.status === "Delivered"
        ).length
      : null;

    const activeBookings = bookings
      ? bookings.filter((b) =>
          ["Pending", "Accepted", "In Progress"].includes(b.status)
        ).length
      : null;
    const completedBookings = bookings
      ? bookings.filter((b) => b.status === "Completed").length
      : null;

    const verifiedRevenue = payments
      ? payments
          .filter((p) => p.finalStatus === "APPROVED")
          .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
      : null;

    const ownersInRange =
      preset === "all" && data?.counts?.ownersCount !== null && data?.counts?.ownersCount !== undefined
        ? data.counts.ownersCount
        : complaints || bookings
          ? new Set([
              ...(complaints?.map((c) =>
                typeof c.owner_id === "object" ? c.owner_id?._id : c.owner_id
              ) ?? []),
              ...(bookings?.map((b) => b.ownerId) ?? []),
            ].filter(Boolean)).size
          : null;

    const vehiclesInRange =
      preset === "all" && data?.counts?.vehiclesCount !== null && data?.counts?.vehiclesCount !== undefined
        ? data.counts.vehiclesCount
        : complaints || bookings
          ? new Set([
              ...(complaints?.map((c) =>
                typeof c.vehicle_id === "object" ? c.vehicle_id?._id : c.vehicle_id
              ) ?? []),
              ...(bookings?.map((b) => b.vehicleId) ?? []),
            ].filter(Boolean)).size
          : null;

    const activeSubs =
      preset === "all" && data?.counts?.activeSubscriptions !== null && data?.counts?.activeSubscriptions !== undefined
        ? data.counts.activeSubscriptions
        : subscriptions
          ? subscriptions.filter((s) => s.subscriptionStatus === "ACTIVE").length
          : null;

    return {
      ownersCount: ownersInRange,
      workshopsCount: workshops ? workshops.length : null,
      vehiclesCount: vehiclesInRange,
      totalComplaints: complaints ? complaints.length : null,
      pendingComplaints,
      resolvedComplaints,
      activeBookings,
      completedBookings,
      activeSubs,
      pendingPaymentApprovals: data?.counts?.pendingPaymentApprovals ?? null,
      verifiedRevenue,
      pendingVerifications: workshops
        ? workshops.filter((w) => !w.is_verified).length
        : null,
    };
  }, [filtered, preset, data]);

  // Real chart datasets
  const registrationSeries = useMemo(() => {
    const map = new Map<string, { date: string; owners: number; garages: number }>();
    const addPoint = (dateStr: string | undefined, type: "owners" | "garages") => {
      const k = dayKey(dateStr);
      if (!k) return;
      const cur = map.get(k) || { date: k, owners: 0, garages: 0 };
      cur[type] += 1;
      map.set(k, cur);
    };

    const seenOwners = new Set<string>();
    for (const s of filtered.subscriptions ?? []) {
      if (s.userRole === "owner" && s.userId && !seenOwners.has(s.userId)) {
        seenOwners.add(s.userId);
        addPoint(s.createdAt || s.startDate, "owners");
      }
    }
    for (const w of filtered.workshops ?? []) {
      addPoint(w.created_at, "garages");
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [filtered.subscriptions, filtered.workshops]);

  const trendsSeries = useMemo(() => {
    const map = new Map<
      string,
      { date: string; complaints: number; bookings: number }
    >();
    for (const c of filtered.complaints ?? []) {
      const k = dayKey(c.created_at);
      if (!k) continue;
      const cur = map.get(k) || { date: k, complaints: 0, bookings: 0 };
      cur.complaints += 1;
      map.set(k, cur);
    }
    for (const b of filtered.bookings ?? []) {
      const k = dayKey(b.createdAt || b.bookingDate);
      if (!k) continue;
      const cur = map.get(k) || { date: k, complaints: 0, bookings: 0 };
      cur.bookings += 1;
      map.set(k, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [filtered.complaints, filtered.bookings]);

  const complaintStatusSeries = useMemo(() => {
    if (!filtered.complaints) return [];
    const counts = new Map<string, number>();
    for (const c of filtered.complaints) {
      counts.set(c.status, (counts.get(c.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filtered.complaints]);

  const subscriptionDistSeries = useMemo(() => {
    if (!filtered.subscriptions) return [];
    const counts = new Map<string, number>();
    for (const s of filtered.subscriptions) {
      const label = `${s.planName} (${s.userRole})`;
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([plan, count]) => ({ plan, count }));
  }, [filtered.subscriptions]);

  const monthlyRevenueSeries = useMemo(() => {
    if (!filtered.payments) return [];
    const map = new Map<string, { month: string; sortTs: number; revenue: number }>();
    for (const p of filtered.payments) {
      if (p.finalStatus !== "APPROVED") continue;
      const m = monthKey(p.createdAt);
      if (!m) continue;
      const d = new Date(p.createdAt || "");
      const sortTs = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      const cur = map.get(m) || { month: m, sortTs, revenue: 0 };
      cur.revenue += Number(p.amount) || 0;
      map.set(m, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.sortTs - b.sortTs)
      .map(({ month, revenue }) => ({ month, revenue }));
  }, [filtered.payments]);

  const garageActivitySeries = useMemo(() => {
    const map = new Map<string, { garage: string; bookings: number; completed: number }>();
    for (const b of filtered.bookings ?? []) {
      const name = b.workshopName || "Unnamed Garage";
      const cur = map.get(name) || { garage: name, bookings: 0, completed: 0 };
      cur.bookings += 1;
      if (b.status === "Completed") cur.completed += 1;
      map.set(name, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 6);
  }, [filtered.bookings]);

  if (overviewQuery.isError) {
    return (
      <ErrorState
        title="Dashboard Overview Unavailable"
        description={
          overviewQuery.error instanceof Error
            ? overviewQuery.error.message
            : "Failed to fetch live FIXORA backend data."
        }
        onRetry={() => overviewQuery.refetch()}
      />
    );
  }

  const loading = overviewQuery.isLoading;
  const pendingGarages = (data?.workshops ?? []).filter((w) => !w.is_verified);
  const pendingApprovals = data?.reviewQueue ?? [];

  return (
    <div className="space-y-6">
      {/* Page Title & Date Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Ecosystem Overview
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Real-time operational metrics synchronized from the centralized FIXORA backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "today", label: "Today" },
              { id: "7d", label: "Last 7 Days" },
              { id: "30d", label: "Last 30 Days" },
              { id: "all", label: "All Time" },
              { id: "custom", label: "Custom" },
            ] as const
          ).map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={preset === item.id ? "default" : "outline"}
              onClick={() => setPreset(item.id)}
            >
              {item.id === "custom" ? <Calendar className="h-3.5 w-3.5" /> : null}
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      {preset === "custom" ? (
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-[#64748B]">From</label>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-[#64748B]">To</label>
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-40"
              />
            </div>
          </div>
        </Card>
      ) : null}

      {data &&
      (!data.availability.complaints ||
        !data.availability.bookings ||
        !data.availability.payments) ? (
        <BackendGapBanner
          title="Partial Backend Data Availability"
          message="One or more upstream FIXORA backend endpoints did not respond. Unavailable metrics display 'Data Unavailable' rather than fabricated numbers."
        />
      ) : null}

      {/* 12 Primary KPI Cards */}
      {loading ? (
        <CardGridSkeleton count={12} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Vehicle Owners"
            value={metrics.ownersCount}
            subtitle="Registered customer accounts"
            icon={<Users className="h-4 w-4" />}
            tone="primary"
          />
          <StatCard
            title="Garage Owners"
            value={metrics.workshopsCount}
            subtitle="Partner workshops on FIXORA"
            icon={<Building2 className="h-4 w-4" />}
            tone="primary"
          />
          <StatCard
            title="Registered Vehicles"
            value={metrics.vehiclesCount}
            subtitle="Active fleet in complaints & bookings"
            icon={<Car className="h-4 w-4" />}
          />
          <StatCard
            title="Total Complaints"
            value={metrics.totalComplaints}
            subtitle="Reported across web & Flutter"
            icon={<AlertCircle className="h-4 w-4" />}
            tone="warning"
          />
          <StatCard
            title="Pending Complaints"
            value={metrics.pendingComplaints}
            subtitle="Awaiting workshop acceptance"
            icon={<Clock className="h-4 w-4" />}
            tone="warning"
          />
          <StatCard
            title="Resolved Complaints"
            value={metrics.resolvedComplaints}
            subtitle="Completed & delivered repairs"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            title="Active Repair Bookings"
            value={metrics.activeBookings}
            subtitle="Pending, Accepted & In Progress"
            icon={<CalendarCheck className="h-4 w-4" />}
            tone="primary"
          />
          <StatCard
            title="Completed Repairs"
            value={metrics.completedBookings}
            subtitle="Finished service bookings"
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            title="Active Subscriptions"
            value={metrics.activeSubs}
            subtitle="Active owner & garage plans"
            icon={<CreditCard className="h-4 w-4" />}
            tone="primary"
          />
          <StatCard
            title="Pending Payment Approvals"
            value={metrics.pendingPaymentApprovals}
            subtitle="Gateway-verified, awaiting review"
            icon={<CheckSquare className="h-4 w-4" />}
            tone="warning"
          />
          <StatCard
            title="Verified Payment Revenue"
            value={
              metrics.verifiedRevenue === null
                ? null
                : formatINR(metrics.verifiedRevenue)
            }
            subtitle="Approved Razorpay transactions"
            icon={<IndianRupee className="h-4 w-4" />}
            tone="success"
          />
          <StatCard
            title="Pending Garage Verifications"
            value={metrics.pendingVerifications}
            subtitle="Workshops awaiting approval"
            icon={<ShieldCheck className="h-4 w-4" />}
            tone="warning"
          />
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Complaint & Repair Booking Trends</CardTitle>
            <CardDescription>
              Daily volume derived from real backend complaints and bookings
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {trendsSeries.length === 0 ? (
              <EmptyState
                title="No Trend Data in Range"
                description="No complaints or repair bookings fall within the selected date range."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendsSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="complaints"
                    name="Complaints"
                    stroke="#F59E0B"
                    fill="#FEF3C7"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="bookings"
                    name="Bookings"
                    stroke="#2563EB"
                    fill="#EFF6FF"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Verified Monthly Revenue (INR)</CardTitle>
            <CardDescription>
              Strictly calculated from gateway-verified and approved Razorpay payments
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {monthlyRevenueSeries.length === 0 ? (
              <EmptyState
                title="No Approved Revenue Yet"
                description="No approved Razorpay payments found in the selected period."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyRevenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    formatter={(val) => formatINR(Number(val ?? 0))}
                  />
                  <Bar
                    dataKey="revenue"
                    name="Verified Revenue"
                    fill="#16A34A"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Complaint Status Distribution</CardTitle>
            <CardDescription>
              Live breakdown using official FIXORA complaint statuses
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {complaintStatusSeries.length === 0 ? (
              <EmptyState
                title="No Complaints Recorded"
                description="Complaint distribution appears once records exist."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={complaintStatusSeries}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {complaintStatusSeries.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscription Distribution</CardTitle>
            <CardDescription>
              Subscribers grouped by active/historical plan tier and role
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {subscriptionDistSeries.length === 0 ? (
              <EmptyState
                title="No Subscription Records"
                description="Paid and trial subscription records will render here."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subscriptionDistSeries} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="plan"
                    width={140}
                    tick={{ fontSize: 11, fill: "#0F172A" }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Subscriptions"
                    fill="#2563EB"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registrations Over Time</CardTitle>
            <CardDescription>
              New garages & subscribed owners by registration date
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {registrationSeries.length === 0 ? (
              <EmptyState
                title="No Registration Timestamps"
                description="No dated workshop or subscriber registrations found in this window."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={registrationSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="owners" name="Owners" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="garages" name="Garages" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Garage Activity (Top Workshops)</CardTitle>
            <CardDescription>
              Total vs completed repair bookings per workshop
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {garageActivitySeries.length === 0 ? (
              <EmptyState
                title="No Garage Booking Activity"
                description="Workshop booking activity will appear once repair slots are booked."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={garageActivitySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="garage" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="bookings" name="Total Bookings" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#16A34A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pending Administrative Actions & Backend Connection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pending Administrative Actions</CardTitle>
              <CardDescription>
                Items requiring immediate Super Admin review
              </CardDescription>
            </div>
            <Activity className="h-4 w-4 text-[#2563EB]" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Payment Approvals Queue
                </p>
                <p className="text-xs text-[#64748B]">
                  {pendingApprovals.length} gateway-verified Razorpay payment(s) awaiting manual approval
                </p>
              </div>
              <Link
                href="/dashboard/payment-approvals"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Review <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Garage Verification Queue
                </p>
                <p className="text-xs text-[#64748B]">
                  {pendingGarages.length} workshop(s) awaiting credential verification
                </p>
              </div>
              <Link
                href="/dashboard/garage-verification"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Verify <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Unassigned / Pending Complaints
                </p>
                <p className="text-xs text-[#64748B]">
                  {metrics.pendingComplaints ?? "Data Unavailable"} pending complaint(s) across customers
                </p>
              </div>
              <Link
                href="/dashboard/complaints"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Inspect <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Backend Connection Status</CardTitle>
            <CardDescription>Centralized API & MongoDB health</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Status</span>
              {healthQuery.data?.reachable ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                  <Wifi className="h-3.5 w-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                  <WifiOff className="h-3.5 w-3.5" /> Disconnected
                </span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Latency</span>
              <span className="font-mono font-medium text-[#0F172A]">
                {healthQuery.data?.latencyMs !== undefined
                  ? `${healthQuery.data.latencyMs} ms`
                  : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Endpoint</span>
              <span className="font-mono text-[#0F172A] truncate max-w-[170px]">
                {healthQuery.data?.baseUrl || "https://fixora-wine.vercel.app"}
              </span>
            </div>
            <div className="pt-2 border-t border-[#E2E8F0]">
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
              >
                Open Diagnostics & Settings <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Complaints</CardTitle>
              <CardDescription>Latest customer fault submissions</CardDescription>
            </div>
            <Link href="/dashboard/complaints" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {!filtered.complaints || filtered.complaints.length === 0 ? (
              <p className="text-sm text-[#64748B]">No recent complaints in selected range.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {filtered.complaints.slice(0, 5).map((c) => (
                  <div key={c._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {c.title}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {typeof c.owner_id === "object" ? c.owner_id?.name : "Owner"} ·{" "}
                        {formatDate(c.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Repair Bookings</CardTitle>
              <CardDescription>Latest garage service slot bookings</CardDescription>
            </div>
            <Link href="/dashboard/bookings" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {!filtered.bookings || filtered.bookings.length === 0 ? (
              <p className="text-sm text-[#64748B]">No recent bookings in selected range.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {filtered.bookings.slice(0, 5).map((b) => (
                  <div key={b._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {b.bookingId} · {b.vehicleName}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {b.workshopName} · {b.preferredDate}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Razorpay Payments</CardTitle>
              <CardDescription>Latest payment orders & verifications</CardDescription>
            </div>
            <Link href="/dashboard/payments" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {!filtered.payments || filtered.payments.length === 0 ? (
              <p className="text-sm text-[#64748B]">No recent payments in selected range.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {filtered.payments.slice(0, 5).map((p) => (
                  <div key={p._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {p.internalPaymentReference} · {formatINR(p.amount)}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {p.purpose} · {formatDate(p.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={p.finalStatus} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Garage Registrations</CardTitle>
              <CardDescription>Latest workshops registered on FIXORA</CardDescription>
            </div>
            <Link href="/dashboard/garages" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {!filtered.workshops || filtered.workshops.length === 0 ? (
              <p className="text-sm text-[#64748B]">No garage registrations in selected range.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {filtered.workshops.slice(0, 5).map((w) => (
                  <div key={w._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] truncate">
                        {w.name}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {w.city || w.address} · {formatDate(w.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={w.is_verified ? "Verified" : "Unverified"} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
