import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";
import { sanitizeId } from "@/lib/utils";
import type {
  BookingRecord,
  ComplaintRecord,
  PaymentRecord,
  SubscriptionPlanRecord,
  SubscriptionRecord,
  WorkshopRecord,
} from "@/types/fixora";

interface AdminStatsPayload {
  summary?: {
    total_users?: number;
    owners_count?: number;
    workshops_count?: number;
  };
}

interface AdminSubscriptionsPayload {
  subscriptions?: SubscriptionRecord[];
  transactions?: Array<{ status?: string; amount?: number }>;
  summary?: {
    activeCount?: number;
    expiredCount?: number;
    totalSubscriptionRevenue?: number;
  };
}

interface PaymentsHistoryPayload {
  payments?: PaymentRecord[];
  pagination?: { total?: number };
  pendingReviewCount?: number;
}

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:overview" });
  if (!guard.ok) return guard.response;

  const token = guard.session.token;

  const [
    complaintsRes,
    bookingsRes,
    workshopsRes,
    subscriptionsRes,
    paymentsRes,
    reviewQueueRes,
    plansRes,
    statsRes,
  ] = await Promise.allSettled([
    backendFetch<ComplaintRecord[]>("/api/complaints", { token }),
    backendFetch<BookingRecord[] | { bookings: BookingRecord[] }>("/api/bookings", { token }),
    backendFetch<WorkshopRecord[]>("/api/workshops", { token }),
    backendFetch<AdminSubscriptionsPayload>("/api/admin/subscriptions", { token }),
    backendFetch<PaymentsHistoryPayload>("/api/payments/history?limit=50", { token }),
    backendFetch<PaymentsHistoryPayload>(
      "/api/payments/history?scope=review_queue&limit=50",
      { token }
    ),
    backendFetch<{ plans: SubscriptionPlanRecord[] }>("/api/admin/plans", { token }),
    backendFetch<AdminStatsPayload>("/api/admin/stats", { token }),
  ]);

  const complaints =
    complaintsRes.status === "fulfilled" && Array.isArray(complaintsRes.value)
      ? complaintsRes.value
      : null;

  const bookings =
    bookingsRes.status === "fulfilled"
      ? Array.isArray(bookingsRes.value)
        ? bookingsRes.value
        : Array.isArray(bookingsRes.value?.bookings)
          ? bookingsRes.value.bookings
          : null
      : null;

  const workshops =
    workshopsRes.status === "fulfilled" && Array.isArray(workshopsRes.value)
      ? workshopsRes.value
      : null;

  const subscriptionsData =
    subscriptionsRes.status === "fulfilled" ? subscriptionsRes.value : null;

  const paymentsData =
    paymentsRes.status === "fulfilled" ? paymentsRes.value : null;

  const reviewQueueData =
    reviewQueueRes.status === "fulfilled" ? reviewQueueRes.value : null;

  const plans =
    plansRes.status === "fulfilled" && Array.isArray(plansRes.value?.plans)
      ? plansRes.value.plans
      : null;

  const statsSummary =
    statsRes.status === "fulfilled" ? statsRes.value?.summary ?? null : null;

  // Derive unique vehicle IDs from complaints + bookings because GET /api/vehicles is owner-scoped on backend
  const vehicleIds = new Set<string>();
  const ownerIds = new Set<string>();

  if (complaints) {
    for (const c of complaints) {
      const vId = sanitizeId(c.vehicle_id);
      if (vId) vehicleIds.add(vId);
      const oId = sanitizeId(c.owner_id);
      if (oId) ownerIds.add(oId);
    }
  }
  if (bookings) {
    for (const b of bookings) {
      if (b.vehicleId) vehicleIds.add(b.vehicleId);
      if (b.ownerId) ownerIds.add(b.ownerId);
    }
  }
  if (subscriptionsData?.subscriptions) {
    for (const s of subscriptionsData.subscriptions) {
      if (s.userRole === "owner" && s.userId) ownerIds.add(s.userId);
    }
  }

  const res = NextResponse.json({
    availability: {
      complaints: complaints !== null,
      bookings: bookings !== null,
      workshops: workshops !== null,
      subscriptions: subscriptionsData !== null,
      payments: paymentsData !== null,
      reviewQueue: reviewQueueData !== null,
      plans: plans !== null,
      stats: statsSummary !== null,
    },
    counts: {
      ownersCount:
        statsSummary?.owners_count ??
        (complaints || bookings ? ownerIds.size : null),
      workshopsCount:
        workshops !== null
          ? workshops.length
          : statsSummary?.workshops_count ?? null,
      vehiclesCount: complaints || bookings ? vehicleIds.size : null,
      pendingVerificationsCount: workshops
        ? workshops.filter((w) => !w.is_verified).length
        : null,
      pendingPaymentApprovals:
        reviewQueueData?.pendingReviewCount ??
        paymentsData?.pendingReviewCount ??
        null,
      activeSubscriptions:
        subscriptionsData?.summary?.activeCount ??
        (subscriptionsData?.subscriptions
          ? subscriptionsData.subscriptions.filter(
              (s) => s.subscriptionStatus === "ACTIVE"
            ).length
          : null),
    },
    complaints,
    bookings,
    workshops,
    subscriptions: subscriptionsData?.subscriptions ?? null,
    payments: paymentsData?.payments ?? null,
    paymentsTotal: paymentsData?.pagination?.total ?? null,
    reviewQueue: reviewQueueData?.payments ?? null,
    plans,
  });

  return guard.applyCookie(res);
}
