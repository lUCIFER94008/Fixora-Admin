import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";

export async function GET(
  req: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:payment-detail" });
  if (!guard.ok) return guard.response;

  const { paymentId } = await context.params;
  const { searchParams } = new URL(req.url);
  const sync = searchParams.get("sync") === "true" ? "?sync=true" : "";

  try {
    const data = await backendFetch(
      `/api/payments/${encodeURIComponent(paymentId)}${sync}`,
      { token: guard.session.token }
    );
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to load payment details.");
  }
}
