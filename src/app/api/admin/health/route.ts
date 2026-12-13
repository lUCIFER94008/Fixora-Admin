import { NextResponse } from "next/server";
import { getEnvValidationSummary, getServerEnv } from "@/config/env";
import { backendFetch } from "@/lib/backend-client";
import { requireAdminApiGuard } from "@/lib/proxy-guard";

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:health" });
  if (!guard.ok) return guard.response;

  const { FIXORA_API_BASE_URL } = getServerEnv();
  const envSummary = getEnvValidationSummary();
  const started = Date.now();

  try {
    await backendFetch("/api/plans", { timeoutMs: 8_000, retries: 0 });
    const res = NextResponse.json({
      reachable: true,
      statusCode: 200,
      latencyMs: Date.now() - started,
      baseUrl: FIXORA_API_BASE_URL,
      checkedAt: new Date().toISOString(),
      envSummary,
    });
    return guard.applyCookie(res);
  } catch (error) {
    const res = NextResponse.json({
      reachable: false,
      latencyMs: Date.now() - started,
      baseUrl: FIXORA_API_BASE_URL,
      checkedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : "Backend health check failed",
      envSummary,
    });
    return guard.applyCookie(res);
  }
}
