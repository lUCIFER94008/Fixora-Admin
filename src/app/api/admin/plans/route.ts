import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { SubscriptionPlanRecord } from "@/types/fixora";

const createPlanSchema = z.object({
  planId: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(80),
  userRole: z.enum(["owner", "workshop"]),
  description: z.string().max(400).optional().default(""),
  amount: z.number().min(0),
  billingCycle: z.enum(["free", "monthly", "yearly"]),
  durationDays: z.number().int().min(0).optional(),
  vehicleLimit: z.number().int().min(-1).default(1),
  complaintLimit: z.number().int().min(-1).default(-1),
  aiUsageLimit: z.number().int().min(-1).default(5),
  staffLimit: z.number().int().min(1).default(1),
  features: z.array(z.string()).default([]),
  isRecommended: z.boolean().optional(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional(),
});

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:plans" });
  if (!guard.ok) return guard.response;

  try {
    const data = await backendFetch<{ plans: SubscriptionPlanRecord[] }>(
      "/api/admin/plans",
      { token: guard.session.token }
    );
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to load subscription plans.");
  }
}

export async function POST(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:plans-write" });
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => null);
  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid subscription plan payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const data = await backendFetch("/api/admin/plans", {
      method: "POST",
      token: guard.session.token,
      body: parsed.data,
    });
    return guard.applyCookie(NextResponse.json(data, { status: 201 }));
  } catch (error) {
    return handleProxyError(error, "Failed to create subscription plan.");
  }
}
