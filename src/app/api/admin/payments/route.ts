import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:payments" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const query = new URLSearchParams();
  for (const key of [
    "page",
    "limit",
    "purpose",
    "status",
    "fromDate",
    "toDate",
    "search",
    "scope",
  ]) {
    const val = searchParams.get(key);
    if (val) query.set(key, val);
  }
  const qs = query.toString();

  try {
    const data = await backendFetch(`/api/payments/history${qs ? `?${qs}` : ""}`, {
      token: guard.session.token,
    });
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to load payments.");
  }
}
