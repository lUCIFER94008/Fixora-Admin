import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { InvoiceRecord } from "@/types/fixora";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:complaint-invoice" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  try {
    const invoice = await backendFetch<InvoiceRecord>(
      `/api/complaints/${encodeURIComponent(id)}/invoice`,
      { token: guard.session.token }
    );
    return guard.applyCookie(NextResponse.json(invoice));
  } catch (error) {
    return handleProxyError(error, "Failed to load complaint invoice.");
  }
}
