import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";
import type { ComplaintRecord, InvoiceRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:invoices" });
  if (!guard.ok) return guard.response;

  const token = guard.session.token;

  try {
    const direct = await backendFetch<{ invoices: InvoiceRecord[] } | InvoiceRecord[]>(
      "/api/admin/invoices",
      { token, retries: 0 }
    );
    const list = Array.isArray(direct) ? direct : direct?.invoices;
    if (Array.isArray(list)) {
      return guard.applyCookie(
        NextResponse.json({
          invoices: list,
          invoicesEndpointAvailable: true,
        })
      );
    }
  } catch {
    // Fallback to querying real per-complaint invoices via GET /api/complaints/[id]/invoice
  }

  try {
    const complaints = await backendFetch<ComplaintRecord[]>("/api/complaints", { token });
    const candidateComplaints = (Array.isArray(complaints) ? complaints : []).slice(0, 30);

    const results = await Promise.allSettled(
      candidateComplaints.map((c) =>
        backendFetch<InvoiceRecord>(
          `/api/complaints/${encodeURIComponent(c._id)}/invoice`,
          { token, retries: 0 }
        )
      )
    );

    const invoices: InvoiceRecord[] = [];
    for (const r of results) {
      if (r.status === "fulfilled" && r.value && r.value._id) {
        invoices.push(r.value);
      }
    }

    return guard.applyCookie(
      NextResponse.json({
        invoices,
        invoicesEndpointAvailable: false,
        note: "FIXORA backend does not yet expose GET /api/admin/invoices. Showing real repair invoices fetched from /api/complaints/[id]/invoice.",
      })
    );
  } catch {
    return guard.applyCookie(
      NextResponse.json({
        invoices: [],
        invoicesEndpointAvailable: false,
      })
    );
  }
}
