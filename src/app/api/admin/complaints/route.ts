import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { ComplaintRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:complaints" });
  if (!guard.ok) return guard.response;

  try {
    const complaints = await backendFetch<ComplaintRecord[]>("/api/complaints", {
      token: guard.session.token,
    });
    return guard.applyCookie(NextResponse.json(complaints));
  } catch (error) {
    return handleProxyError(error, "Failed to load complaints.");
  }
}
