import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { WorkshopRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:workshops" });
  if (!guard.ok) return guard.response;

  try {
    const workshops = await backendFetch<WorkshopRecord[]>("/api/workshops", {
      token: guard.session.token,
    });
    return guard.applyCookie(NextResponse.json(workshops));
  } catch (error) {
    return handleProxyError(error, "Failed to load workshops.");
  }
}
