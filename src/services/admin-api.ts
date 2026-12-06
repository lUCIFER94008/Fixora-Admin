import type {
  AdminActivityEvent,
  BackendHealthStatus,
  BookingRecord,
  BookingStatus,
  ComplaintRecord,
  ComplaintStatus,
  DerivedUserSummary,
  InvoiceRecord,
  NotificationRecord,
  PaymentRecord,
  SessionInfoResponse,
  SubscriptionPlanRecord,
  SubscriptionRecord,
  VehicleRecord,
  WorkshopRecord,
} from "@/types/fixora";

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => "");

  if (!res.ok) {
    const message =
      (data &&
        typeof data === "object" &&
        ("detail" in data || "message" in data) &&
        String(
          (data as Record<string, unknown>).detail ??
            (data as Record<string, unknown>).message
        )) ||
      `Request failed (${res.status})`;

    const code =
      data && typeof data === "object" && "code" in data
        ? String((data as Record<string, unknown>).code)
        : undefined;

    throw new ApiClientError(message, res.status, code);
  }

  return data as T;
}

export interface OverviewResponse {
  availability: {
    complaints: boolean;
    bookings: boolean;
    workshops: boolean;
    subscriptions: boolean;
    payments: boolean;
    reviewQueue: boolean;
    plans: boolean;
    stats: boolean;
  };
  counts: {
    ownersCount: number | null;
    workshopsCount: number | null;
    vehiclesCount: number | null;
    pendingVerificationsCount: number | null;
    pendingPaymentApprovals: number | null;
    activeSubscriptions: number | null;
  };
  complaints: ComplaintRecord[] | null;
  bookings: BookingRecord[] | null;
  workshops: WorkshopRecord[] | null;
  subscriptions: SubscriptionRecord[] | null;
  payments: PaymentRecord[] | null;
  paymentsTotal: number | null;
  reviewQueue: PaymentRecord[] | null;
  plans: SubscriptionPlanRecord[] | null;
}

export const adminApi = {
  getSession: (signal?: AbortSignal) =>
    apiRequest<SessionInfoResponse>("/api/admin/session", { signal }),

  getHealth: (signal?: AbortSignal) =>
    apiRequest<BackendHealthStatus>("/api/admin/health", { signal }),

  getOverview: (signal?: AbortSignal) =>
    apiRequest<OverviewResponse>("/api/admin/overview", { signal }),

  getUsers: (signal?: AbortSignal) =>
    apiRequest<{
      users: DerivedUserSummary[];
      usersEndpointAvailable: boolean;
      note?: string;
    }>("/api/admin/users", { signal }),

  updateUserStatus: (
    userId: string,
    payload: { status: "ACTIVE" | "SUSPENDED"; reason?: string }
  ) =>
    apiRequest<{ success?: boolean; detail?: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/status`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),

  getWorkshops: (signal?: AbortSignal) =>
    apiRequest<WorkshopRecord[]>("/api/admin/workshops", { signal }),

  verifyWorkshop: (
    id: string,
    payload: { decision: "APPROVE" | "REJECT"; reason?: string } = {
      decision: "APPROVE",
    }
  ) =>
    apiRequest<WorkshopRecord>(
      `/api/admin/workshops/${encodeURIComponent(id)}/verify`,
      { method: "PUT", body: JSON.stringify(payload) }
    ),

  updateWorkshopStatus: (
    id: string,
    payload: { status: "Open" | "Suspended" | "Closed"; reason?: string }
  ) =>
    apiRequest<WorkshopRecord>(
      `/api/admin/workshops/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),

  getVehicles: (signal?: AbortSignal) =>
    apiRequest<{
      vehicles: VehicleRecord[];
      vehiclesEndpointAvailable: boolean;
      note?: string;
    }>("/api/admin/vehicles", { signal }),

  getComplaints: (signal?: AbortSignal) =>
    apiRequest<ComplaintRecord[]>("/api/admin/complaints", { signal }),

  getComplaint: (id: string, signal?: AbortSignal) =>
    apiRequest<ComplaintRecord>(`/api/admin/complaints/${encodeURIComponent(id)}`, {
      signal,
    }),

  updateComplaint: (
    id: string,
    payload: {
      status?: ComplaintStatus;
      technician_notes?: string;
      estimated_cost?: number;
      estimated_completion?: string;
      workshop_id?: string;
    }
  ) =>
    apiRequest<ComplaintRecord>(`/api/admin/complaints/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getComplaintInvoice: (id: string, signal?: AbortSignal) =>
    apiRequest<InvoiceRecord>(
      `/api/admin/complaints/${encodeURIComponent(id)}/invoice`,
      { signal }
    ),

  getBookings: (
    params: { status?: string; search?: string; page?: number; limit?: number } = {},
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.search) qs.set("search", params.search);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<BookingRecord[] | { bookings: BookingRecord[]; pagination?: unknown }>(
      `/api/admin/bookings${suffix}`,
      { signal }
    );
  },

  updateBookingStatus: (
    id: string,
    payload: {
      status: BookingStatus;
      estimatedCost?: number;
      finalCost?: number;
    }
  ) =>
    apiRequest<BookingRecord>(
      `/api/admin/bookings/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),

  getPlans: (signal?: AbortSignal) =>
    apiRequest<{ plans: SubscriptionPlanRecord[] }>("/api/admin/plans", { signal }),

  updatePlan: (id: string, payload: Partial<SubscriptionPlanRecord>) =>
    apiRequest<{ plan: SubscriptionPlanRecord; note?: string }>(
      `/api/admin/plans/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),

  getSubscriptions: (
    params: { status?: string; role?: string } = {},
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.role) qs.set("role", params.role);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{
      subscriptions: SubscriptionRecord[];
      transactions: Array<{
        _id: string;
        userId: string;
        planId: string;
        planName: string;
        amount: number;
        status: string;
        razorpayOrderId: string;
        razorpayPaymentId?: string;
        createdAt?: string;
      }>;
      summary: {
        activeCount: number;
        expiredCount: number;
        totalSubscriptionRevenue: number;
      };
    }>(`/api/admin/subscriptions${suffix}`, { signal });
  },

  getPayments: (
    params: {
      page?: number;
      limit?: number;
      purpose?: string;
      status?: string;
      fromDate?: string;
      toDate?: string;
      search?: string;
      scope?: string;
    } = {},
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.purpose) qs.set("purpose", params.purpose);
    if (params.status) qs.set("status", params.status);
    if (params.fromDate) qs.set("fromDate", params.fromDate);
    if (params.toDate) qs.set("toDate", params.toDate);
    if (params.search) qs.set("search", params.search);
    if (params.scope) qs.set("scope", params.scope);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{
      payments: PaymentRecord[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
      pendingReviewCount: number;
    }>(`/api/admin/payments${suffix}`, { signal });
  },

  syncPayment: (paymentId: string) =>
    apiRequest<{ payment: PaymentRecord }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}?sync=true`
    ),

  reviewPayment: (
    paymentId: string,
    payload: { decision: "APPROVE" | "REJECT"; reason?: string }
  ) =>
    apiRequest<{ success: boolean; payment: PaymentRecord }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/review`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),

  refundPayment: (
    paymentId: string,
    payload: { reason: string; amount?: number }
  ) =>
    apiRequest<{ success: boolean; payment: PaymentRecord }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/refund`,
      { method: "POST", body: JSON.stringify(payload) }
    ),

  getPaymentReceipt: (paymentId: string) =>
    apiRequest<{ success: boolean; receipt: Record<string, unknown> }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/receipt`
    ),

  getInvoices: (signal?: AbortSignal) =>
    apiRequest<{
      invoices: InvoiceRecord[];
      invoicesEndpointAvailable: boolean;
      note?: string;
    }>("/api/admin/invoices", { signal }),

  getNotifications: (signal?: AbortSignal) =>
    apiRequest<{ notifications: NotificationRecord[]; broadcastSupported: boolean }>(
      "/api/admin/notifications",
      { signal }
    ),

  markNotificationRead: (payload: { id?: string; readAll?: boolean }) =>
    apiRequest<{ success?: boolean }>("/api/admin/notifications", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  sendNotification: (payload: {
    audience: "all" | "owners" | "workshops" | "selected";
    userIds?: string[];
    title: string;
    message: string;
    type: "info" | "success" | "warning" | "error";
  }) =>
    apiRequest("/api/admin/notifications", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getActivityLogs: (signal?: AbortSignal) =>
    apiRequest<{
      events: AdminActivityEvent[];
      auditEndpointAvailable: boolean;
      note?: string;
    }>("/api/admin/activity-logs", { signal }),
};
