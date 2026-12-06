import { NextResponse } from "next/server";
import { z } from "zod";
import { backendFetch } from "@/lib/backend-client";
import { handleProxyError, requireAdminApiGuard } from "@/lib/proxy-guard";
import type { NotificationRecord } from "@/types/fixora";

const patchSchema = z.object({
  id: z.string().optional(),
  readAll: z.boolean().optional(),
});

const broadcastSchema = z.object({
  audience: z.enum(["all", "owners", "workshops", "selected"]),
  userIds: z.array(z.string()).optional(),
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(4).max(1000),
  type: z.enum(["info", "success", "warning", "error"]).default("info"),
});

export async function GET(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:notifications" });
  if (!guard.ok) return guard.response;

  try {
    const list = await backendFetch<NotificationRecord[]>("/api/notifications", {
      token: guard.session.token,
    });
    return guard.applyCookie(
      NextResponse.json({
        notifications: Array.isArray(list) ? list : [],
        broadcastSupported: false,
      })
    );
  } catch (error) {
    return handleProxyError(error, "Failed to load notifications.");
  }
}

export async function PATCH(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:notifications" });
  if (!guard.ok) return guard.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Invalid notification payload." }, { status: 400 });
  }

  try {
    const data = await backendFetch("/api/notifications", {
      method: "PATCH",
      token: guard.session.token,
      body: parsed.data,
    });
    return guard.applyCookie(NextResponse.json(data));
  } catch (error) {
    return handleProxyError(error, "Failed to update notification.");
  }
}

export async function POST(req: Request) {
  const guard = await requireAdminApiGuard(req, { rateLimitNamespace: "admin:notifications-send" });
  if (!guard.ok) return guard.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = broadcastSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { detail: "Invalid broadcast payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const data = await backendFetch("/api/admin/notifications", {
      method: "POST",
      token: guard.session.token,
      body: parsed.data,
    });
    return guard.applyCookie(NextResponse.json(data));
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
            "Broadcast/push notification endpoint (POST /api/admin/notifications) is not yet implemented on the FIXORA backend. Delivery was not simulated.",
          code: "BACKEND_ENDPOINT_MISSING",
        },
        { status: 501 }
      );
    }
    return handleProxyError(error, "Failed to dispatch notification.");
  }
}
