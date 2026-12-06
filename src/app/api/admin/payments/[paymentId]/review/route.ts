import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const reviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(500).optional().default(""),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const guard = await requireAdminApiGuard(req, {
    rateLimitNamespace: "admin:payment-review",
    maxRequests: 30,
  });
  if (!guard.ok) return guard.response;

  const { paymentId } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const parsed = reviewSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Decision must be APPROVE or REJECT.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  if (parsed.data.decision === "REJECT" && parsed.data.reason.length < 3) {
    return NextResponse.json(
      { detail: "Please provide a rejection reason (at least 3 characters)." },
      { status: 400 }
    );
  }

  try {
    const data = await backendFetch(
      `/api/payments/${encodeURIComponent(paymentId)}/review`,
      {
        method: "PATCH",
        token: guard.session.token,
        body: parsed.data,
      }
    );
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to review payment.");
  }
}
