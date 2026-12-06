import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const refundSchema = z.object({
  reason: z.string().trim().min(3).max(500),
  amount: z.number().positive().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const guard = await requireAdminApiGuard(req, {
    rateLimitNamespace: "admin:payment-refund",
    maxRequests: 15,
  });
  if (!guard.ok) return guard.response;

  const { paymentId } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const parsed = refundSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid refund payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const data = await backendFetch(
      `/api/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: "POST",
        token: guard.session.token,
        body: parsed.data,
      }
    );
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to process refund.");
  }
}
