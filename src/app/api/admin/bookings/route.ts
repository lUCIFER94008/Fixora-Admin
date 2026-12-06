import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { BookingRecord } from "@/types/fixora";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:bookings" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(req.url);
  const query = new URLSearchParams();
  for (const key of ["status", "search", "page", "limit"]) {
    const val = searchParams.get(key);
    if (val) query.set(key, val);
  }
  const qs = query.toString();

  try {
    const data = await backendFetch<BookingRecord[] | { bookings: BookingRecord[]; pagination?: unknown }>(
      `/api/bookings${qs ? `?${qs}` : ""}`,
      { token: guard.session.token }
    );
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to load repair bookings.");
  }
}
