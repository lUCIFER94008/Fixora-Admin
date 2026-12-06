import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const bookingStatusSchema = z.object({
  status: z.enum([
    "Pending",
    "Accepted",
    "In Progress",
    "Rejected",
    "Completed",
    "Cancelled",
  ]),
  estimatedCost: z.number().nonnegative().optional(),
  finalCost: z.number().nonnegative().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:booking-status" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const parsed = bookingStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid booking status payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = await backendFetch(
      `/api/bookings/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        token: guard.session.token,
        body: parsed.data,
      }
    );
    return guard.applyCookie(NextResponse.json(updated));
  } catch (error) {
    return handleProxyError(error, "Failed to update booking status.");
  }
}
