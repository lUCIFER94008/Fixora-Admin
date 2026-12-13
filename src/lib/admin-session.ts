import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  getIdentity,
  PASSPORT_COOKIE_NAME,
  PASSPORT_HEADER_NAME,
} from "@vercel/passport";
import {
  assertExchangeSecret,
  assertSessionSecret,
  getServerEnv,
} from "@/config/env";
import { backendFetch } from "@/lib/backend-client";
import type { AdminUserProfile } from "@/types/fixora";

export const ADMIN_SESSION_COOKIE = "fixora_admin_session";

export interface AdminSessionPayload {
  token: string;
  user: AdminUserProfile;
  authMethod: "dev_exchange" | "vercel_passport";
  issuedAt: number;
  expiresAt: number;
}

export interface ResolvedAdminSession {
  authenticated: boolean;
  session: AdminSessionPayload | null;
  shouldSetCookie: boolean;
  authMode: "dev_exchange" | "vercel_passport" | "cookie" | "unauthenticated";
  blockerReason?: string;
}

function deriveAesKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

export function sealSessionPayload(payload: AdminSessionPayload): string {
  const secret = assertSessionSecret();
  const key = deriveAesKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function unsealSessionPayload(
  rawCookie: string
): AdminSessionPayload | null {
  try {
    const secret = assertSessionSecret();
    const parts = rawCookie.split(".");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    if (!ivB64 || !tagB64 || !dataB64) return null;

    const key = deriveAesKey(secret);
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const ciphertext = Buffer.from(dataB64, "base64url");

    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as AdminSessionPayload;
    if (
      !parsed ||
      typeof parsed.token !== "string" ||
      !parsed.user ||
      parsed.user.role !== "admin" ||
      typeof parsed.expiresAt !== "number" ||
      Date.now() >= parsed.expiresAt
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AdminExchangeResponse {
  access_token: string;
  token_type: string;
  user: AdminUserProfile;
}

async function exchangeViaDevelopmentSecret(): Promise<AdminSessionPayload> {
  const env = getServerEnv();
  if (env.NODE_ENV === "production" || env.ADMIN_DEV_AUTH !== "true") {
    throw new Error("Development exchange is disabled.");
  }

  // Ensures ADMIN_SESSION_SECRET and ADMIN_SESSION_EXCHANGE_SECRET are both valid & distinct
  assertSessionSecret();
  const secret = assertExchangeSecret();

  const timestamp = String(Date.now());
  const nonce = randomBytes(24).toString("base64url").slice(0, 32);
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${nonce}`)
    .digest("hex");

  const data = await backendFetch<AdminExchangeResponse>(
    "/api/auth/admin-session",
    {
      method: "POST",
      headers: {
        "x-fixora-admin-timestamp": timestamp,
        "x-fixora-admin-nonce": nonce,
        "x-fixora-admin-signature": signature,
      },
      timeoutMs: 12_000,
      retries: 0,
    }
  );

  if (!data?.access_token || data.user?.role !== "admin") {
    throw new Error("Backend did not return a valid administrator session.");
  }

  const now = Date.now();
  return {
    token: data.access_token,
    user: data.user,
    authMethod: "dev_exchange",
    issuedAt: now,
    expiresAt: now + env.ADMIN_SESSION_TTL_SECONDS * 1000,
  };
}

async function exchangeViaVercelPassport(
  passportToken: string
): Promise<AdminSessionPayload> {
  const env = getServerEnv();
  assertSessionSecret();

  const data = await backendFetch<AdminExchangeResponse>(
    "/api/auth/admin-session",
    {
      method: "POST",
      headers: {
        [PASSPORT_HEADER_NAME]: passportToken,
      },
      timeoutMs: 12_000,
      retries: 0,
    }
  );

  if (!data?.access_token || data.user?.role !== "admin") {
    throw new Error("Vercel Passport administrator verification failed.");
  }

  const now = Date.now();
  return {
    token: data.access_token,
    user: data.user,
    authMethod: "vercel_passport",
    issuedAt: now,
    expiresAt: now + env.ADMIN_SESSION_TTL_SECONDS * 1000,
  };
}

export function validateTimingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function resolveAdminSession(): Promise<ResolvedAdminSession> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (rawCookie) {
    const existing = unsealSessionPayload(rawCookie);
    if (existing) {
      return {
        authenticated: true,
        session: existing,
        shouldSetCookie: false,
        authMode: "cookie",
      };
    }
  }

  const headerStore = await headers();
  const directPassportHeader = headerStore.get(PASSPORT_HEADER_NAME);
  const directPassportCookie = cookieStore.get(PASSPORT_COOKIE_NAME)?.value;

  // Resolve Vercel Passport from either `x-vercel-oidc-passport-token` header
  // or `_vercel_passport` cookie (including chunked cookies), never synthesizing
  // fake local identities (`development: false`).
  let passportToken: string | null = directPassportHeader;
  if (!passportToken && (directPassportCookie || headerStore.get("cookie"))) {
    try {
      const identity = await getIdentity(
        {
          headers: headerStore,
          cookies: cookieStore,
        },
        {
          development: false,
          verifyOptions: {
            ...(env.VERCEL_PASSPORT_OWNER_ID
              ? { ownerId: env.VERCEL_PASSPORT_OWNER_ID }
              : {}),
            ...(env.VERCEL_PASSPORT_PROJECT_ID
              ? { projectId: env.VERCEL_PASSPORT_PROJECT_ID }
              : {}),
          },
        }
      );
      if (identity?.verified && identity.token) {
        passportToken = identity.token;
      }
    } catch (error) {
      return {
        authenticated: false,
        session: null,
        shouldSetCookie: false,
        authMode: "unauthenticated",
        blockerReason:
          error instanceof Error
            ? `Vercel Passport verification error: ${error.message}`
            : "Vercel Passport token verification failed.",
      };
    }
  }

  if (passportToken) {
    try {
      const exchanged = await exchangeViaVercelPassport(passportToken);
      return {
        authenticated: true,
        session: exchanged,
        shouldSetCookie: true,
        authMode: "vercel_passport",
      };
    } catch (error) {
      return {
        authenticated: false,
        session: null,
        shouldSetCookie: false,
        authMode: "unauthenticated",
        blockerReason:
          error instanceof Error
            ? error.message
            : "Vercel Passport identity verification failed.",
      };
    }
  }

  if (env.NODE_ENV !== "production" && env.ADMIN_DEV_AUTH === "true") {
    try {
      const exchanged = await exchangeViaDevelopmentSecret();
      return {
        authenticated: true,
        session: exchanged,
        shouldSetCookie: true,
        authMode: "dev_exchange",
      };
    } catch (error) {
      return {
        authenticated: false,
        session: null,
        shouldSetCookie: false,
        authMode: "unauthenticated",
        blockerReason:
          error instanceof Error
            ? error.message
            : "Development admin exchange failed.",
      };
    }
  }

  return {
    authenticated: false,
    session: null,
    shouldSetCookie: false,
    authMode: "unauthenticated",
    blockerReason:
      env.NODE_ENV === "production"
        ? "Vercel Passport identity (x-vercel-oidc-passport-token / _vercel_passport) was not found on this request. Ensure Vercel Authentication protects the production domain and VERCEL_PASSPORT_OWNER_ID & VERCEL_PASSPORT_PROJECT_ID match the FIXORA backend."
        : "No verified administrator session. Either connect to a local FIXORA backend with ADMIN_DEV_AUTH=true and matching ADMIN_SESSION_EXCHANGE_SECRET in .env.local, or access the production deployment protected by Vercel Authentication.",
  };
}

export function getSessionCookieOptions(expiresAt: number) {
  const env = getServerEnv();
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(expiresAt),
  };
}
