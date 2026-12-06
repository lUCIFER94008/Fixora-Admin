import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { ComplaintRecord } from "@/types/fixora";

const updateComplaintSchema = z.object({
  status: z
    .enum([
      "Pending",
      "Accepted",
      "Inspection",
      "Repair Started",
      "Waiting Parts",
      "Completed",
      "Delivered",
      "Cancelled",
    ])
    .optional(),
  technician_notes: z.string().max(2000).optional(),
  estimated_cost: z.number().nonnegative().optional(),
  estimated_completion: z.string().max(120).optional(),
  workshop_id: z.string().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:complaint-detail" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  try {
    const complaint = await backendFetch<ComplaintRecord>(
      `/api/complaints/${encodeURIComponent(id)}`,
      { token: guard.session.token }
    );
    return guard.applyCookie(NextResponse.json(complaint));
  } catch (error) {
    return handleProxyError(error, "Failed to load complaint details.");
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:complaint-update" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const parsed = updateComplaintSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid complaint update payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = await backendFetch(
      `/api/complaints/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        token: guard.session.token,
        body: parsed.data,
      }
    );
    return guard.applyCookie(NextResponse.json(updated));
  } catch (error) {
    return handleProxyError(error, "Failed to update complaint.");
  }
}
