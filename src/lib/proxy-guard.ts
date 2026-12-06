import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getSessionCookieOptions,
  resolveAdminSession,
  sealSessionPayload,
  type AdminSessionPayload,
} from "@/lib/admin-session";
import { BackendApiError } from "@/lib/backend-client";
import { validateSameOriginMutation } from "@/lib/csrf";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export type GuardResult =
  | {
      ok: true;
      session: AdminSessionPayload;
      applyCookie: (res: NextResponse) => NextResponse;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireAdminApiGuard(
  req: Request,
  options: { rateLimitNamespace?: string; maxRequests?: number } = {}
): Promise<GuardResult> {
  const csrfError = validateSameOriginMutation(req);
  if (csrfError) {
    return { ok: false, response: csrfError };
  }

  const resolved = await resolveAdminSession();
  if (!resolved.authenticated || !resolved.session) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          detail:
            resolved.blockerReason ||
            "Unauthorized: Verified administrator session required.",
          code: "ADMIN_UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }

  const rl = checkRateLimit(
    options.rateLimitNamespace || "admin:api",
    getClientKey(req.headers, resolved.session.user._id),
    options.maxRequests ?? 120,
    60_000
  );
  if (!rl.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          detail: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.`,
          code: "RATE_LIMITED",
        },
        { status: 429 }
      ),
    };
  }

  const applyCookie = (res: NextResponse): NextResponse => {
    if (resolved.shouldSetCookie && resolved.session) {
      const sealed = sealSessionPayload(resolved.session);
      res.cookies.set(
        ADMIN_SESSION_COOKIE,
        sealed,
        getSessionCookieOptions(resolved.session.expiresAt)
      );
    }
    return res;
  };

  return { ok: true, session: resolved.session, applyCookie };
}

export function handleProxyError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof BackendApiError) {
    return NextResponse.json(
      {
        detail: error.message,
        code: error.code || "BACKEND_ERROR",
      },
      { status: error.status }
    );
  }
  console.error("Admin API proxy error:", error instanceof Error ? error.message : error);
  return NextResponse.json(
    { detail: fallbackMessage, code: "INTERNAL_PROXY_ERROR" },
    { status: 500 }
  );
}
