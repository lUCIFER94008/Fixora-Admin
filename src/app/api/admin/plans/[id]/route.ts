import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const patchPlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().max(400).optional(),
  amount: z.number().min(0).optional(),
  billingCycle: z.enum(["free", "monthly", "yearly"]).optional(),
  durationDays: z.number().int().min(0).optional(),
  vehicleLimit: z.number().int().min(-1).optional(),
  complaintLimit: z.number().int().min(-1).optional(),
  aiUsageLimit: z.number().int().min(-1).optional(),
  staffLimit: z.number().int().min(1).optional(),
  features: z.array(z.string()).optional(),
  isPopular: z.boolean().optional(),
  isRecommended: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:plans-write" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (id === "owner_free") {
    return NextResponse.json(
      {
        detail:
          "Protected plan: Free Vehicle Owner Plan (₹0, 1 vehicle, 3 complaints, 5 AI scans/month) cannot be modified.",
      },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = patchPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid plan update payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const data = await backendFetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token: guard.session.token,
      body: parsed.data,
    });
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to update subscription plan.");
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:plans-write" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (id === "owner_free") {
    return NextResponse.json(
      { detail: "Protected plan: Free Vehicle Owner Plan cannot be disabled." },
      { status: 403 }
    );
  }

  try {
    const data = await backendFetch(`/api/admin/plans/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token: guard.session.token,
    });
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to disable subscription plan.");
  }
}
