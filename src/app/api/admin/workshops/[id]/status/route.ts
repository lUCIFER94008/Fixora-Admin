import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const workshopStatusSchema = z.object({
  status: z.enum(["Open", "Suspended", "Closed"]),
  reason: z.string().trim().max(500).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:workshop-status" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = workshopStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid workshop status payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const res = await backendFetch(
      `/api/admin/workshops/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        token: guard.session.token,
        body: parsed.data,
      }
    );
    return guard.applyCookie(NextResponse.json(res));
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      (error as { status: number }).status === 404
    ) {
      return NextResponse.json(
        {
          detail:
            "Garage activation/suspension endpoint (PATCH /api/admin/workshops/[id]/status) is not yet implemented on the FIXORA backend.",
          code: "BACKEND_ENDPOINT_MISSING",
        },
        { status: 501 }
      );
    }
    return handleProxyError(error, "Failed to update garage status.");
  }
}
