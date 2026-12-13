import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getSessionCookieOptions,
  resolveAdminSession,
  sealSessionPayload,
} from "@/lib/admin-session";
import { getEnvValidationSummary } from "@/config/env";
import { backendFetch } from "@/lib/backend-client";
import { validateSameOriginMutation } from "@/lib/csrf";

export async function GET() {
  const resolved = await resolveAdminSession();
  const envSummary = getEnvValidationSummary();

  let backendReachable = false;
  try {
    await backendFetch("/api/plans", { timeoutMs: 8_000, retries: 0 });
    backendReachable = true;
  } catch {
    backendReachable = false;
  }

  if (!resolved.authenticated || !resolved.session) {
    return NextResponse.json(
      {
        authenticated: false,
        authMode: resolved.authMode,
        user: null,
        backendReachable,
        blockerReason: resolved.blockerReason,
        envSummary,
      },
      { status: 401 }
    );
  }

  const res = NextResponse.json({
    authenticated: true,
    authMode: resolved.authMode,
    user: resolved.session.user,
    expiresAt: new Date(resolved.session.expiresAt).toISOString(),
    backendReachable,
    envSummary,
  });

  if (resolved.shouldSetCookie) {
    const sealed = sealSessionPayload(resolved.session);
    res.cookies.set(
      ADMIN_SESSION_COOKIE,
      sealed,
      getSessionCookieOptions(resolved.session.expiresAt)
    );
  }

  return res;
}

export async function DELETE(req: Request) {
  const csrfError = validateSameOriginMutation(req);
  if (csrfError) return csrfError;

  const res = NextResponse.json({ success: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}
