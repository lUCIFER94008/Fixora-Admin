import { NextResponse } from "next/server";

export function validateSameOriginMutation(req: Request): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const secFetchSite = req.headers.get("sec-fetch-site");

  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return NextResponse.json(
      { detail: "Forbidden: Cross-site mutation rejected by CSRF policy." },
      { status: 403 }
    );
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json(
          { detail: "Forbidden: Origin mismatch on administrative mutation." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { detail: "Forbidden: Invalid request origin." },
        { status: 403 }
      );
    }
  }

  return null;
}
