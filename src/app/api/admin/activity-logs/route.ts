import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";
import type { AdminActivityEvent, PaymentRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:activity-logs" });
  if (!guard.ok) return guard.response;

  const token = guard.session.token;

  // Check if backend implements dedicated /api/admin/activity-logs
  try {
    const direct = await backendFetch<{ events: AdminActivityEvent[] } | AdminActivityEvent[]>(
      "/api/admin/activity-logs",
      { token, retries: 0 }
    );
    const list = Array.isArray(direct) ? direct : direct?.events;
    if (Array.isArray(list)) {
      return guard.applyCookie(
        NextResponse.json({
          events: list,
          auditEndpointAvailable: true,
        })
      );
    }
  } catch {
    // Aggregate real auditLogs embedded on Payment records without fabricating any events
  }

  const events: AdminActivityEvent[] = [];

  try {
    const paymentsPayload = await backendFetch<{ payments: PaymentRecord[] }>(
      "/api/payments/history?limit=50",
      { token }
    );
    const payments = Array.isArray(paymentsPayload?.payments)
      ? paymentsPayload.payments
      : [];

    for (const p of payments) {
      for (const log of p.auditLogs || []) {
        events.push({
          id: `${p._id}-${log.action}-${log.timestamp}`,
          actorId: log.actorId,
          actorRole: log.actorRole,
          action: log.action,
          target: p.internalPaymentReference || p._id,
          previousStatus: log.previousStatus,
          nextStatus: log.nextStatus,
          note: log.note,
          timestamp: log.timestamp,
          source: "payment_audit",
        });
      }
    }
  } catch {
    // Keep empty if payments endpoint failed
  }

  events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return guard.applyCookie(
    NextResponse.json({
      events,
      auditEndpointAvailable: false,
      note: "Centralized GET /api/admin/activity-logs is not yet implemented on the FIXORA backend. Showing real verified audit logs from Payment records only.",
    })
  );
}
