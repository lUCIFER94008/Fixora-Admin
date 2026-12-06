import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

const verifyBodySchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]).default("APPROVE"),
  reason: z.string().trim().max(500).optional(),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:workshop-verify" });
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const rawBody = await req.json().catch(() => ({}));
  const parsed = verifyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid verification payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    if (parsed.data.decision === "REJECT") {
      // Check if backend supports rejection with reason on PATCH /api/admin/workshops/[id]/verify
      try {
        const res = await backendFetch(
          `/api/admin/workshops/${encodeURIComponent(id)}/verify`,
          {
            method: "PATCH",
            token: guard.session.token,
            body: {
              decision: "REJECT",
              reason: parsed.data.reason || "Rejected by administrator",
            },
          }
        );
        return guard.applyCookie(NextResponse.json(res));
      } catch (err) {
        if (
          err &&
          typeof err === "object" &&
          "status" in err &&
          ((err as { status: number }).status === 404 ||
            (err as { status: number }).status === 405)
        ) {
          return NextResponse.json(
            {
              detail:
                "Garage verification rejection with reason is not yet supported by the FIXORA backend (PUT /api/admin/workshops/[id]/verify only approves).",
              code: "BACKEND_ENDPOINT_MISSING",
            },
            { status: 501 }
          );
        }
        throw err;
      }
    }

    const updated = await backendFetch(
      `/api/admin/workshops/${encodeURIComponent(id)}/verify`,
      {
        method: "PUT",
        token: guard.session.token,
      }
    );
    return guard.applyCookie(NextResponse.json(updated));
  } catch (error) {
    return handleProxyError(error, "Failed to update workshop verification.");
  }
}
