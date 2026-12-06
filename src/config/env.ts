import { z } from "zod";

const serverEnvSchema = z.object({
  FIXORA_API_BASE_URL: z
    .string()
    .url()
    .default("https://fixora-wine.vercel.app")
    .transform((url) => url.replace(/\/+$/, "")),
  ADMIN_SESSION_SECRET: z.string().optional().default(""),
  ADMIN_SESSION_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(300)
    .max(86400)
    .default(28800),
  ADMIN_DEV_AUTH: z
    .enum(["true", "false", ""])
    .optional()
    .default("false"),
  ADMIN_SESSION_EXCHANGE_SECRET: z.string().optional().default(""),
  VERCEL_PASSPORT_OWNER_ID: z.string().optional().default(""),
  VERCEL_PASSPORT_PROJECT_ID: z.string().optional().default(""),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .optional()
    .default("development"),
});

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z
    .string()
    .default("http://localhost:3001")
    .transform((url) => url.replace(/\/+$/, "")),
  NEXT_PUBLIC_CUSTOMER_WEB_URL: z
    .string()
    .default("https://fixora-wine.vercel.app")
    .transform((url) => url.replace(/\/+$/, "")),
  NEXT_PUBLIC_ADMIN_WEB_URL: z
    .string()
    .default("https://admin-nine-kappa-52.vercel.app")
    .transform((url) => url.replace(/\/+$/, "")),
  NEXT_PUBLIC_APP_VERSION: z.string().default("1.0.0"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;
let cachedPublicEnv: PublicEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) return cachedServerEnv;
  const parsed = serverEnvSchema.safeParse({
    FIXORA_API_BASE_URL:
      process.env.FIXORA_API_BASE_URL || "https://fixora-wine.vercel.app",
    ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET || "",
    ADMIN_SESSION_TTL_SECONDS: process.env.ADMIN_SESSION_TTL_SECONDS || 28800,
    ADMIN_DEV_AUTH: process.env.ADMIN_DEV_AUTH || "false",
    ADMIN_SESSION_EXCHANGE_SECRET: process.env.ADMIN_SESSION_EXCHANGE_SECRET || "",
    VERCEL_PASSPORT_OWNER_ID: process.env.VERCEL_PASSPORT_OWNER_ID || "",
    VERCEL_PASSPORT_PROJECT_ID: process.env.VERCEL_PASSPORT_PROJECT_ID || "",
    NODE_ENV: process.env.NODE_ENV || "development",
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) return cachedPublicEnv;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL:
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001",
    NEXT_PUBLIC_CUSTOMER_WEB_URL:
      process.env.NEXT_PUBLIC_CUSTOMER_WEB_URL || "https://fixora-wine.vercel.app",
    NEXT_PUBLIC_ADMIN_WEB_URL:
      process.env.NEXT_PUBLIC_ADMIN_WEB_URL ||
      "https://admin-nine-kappa-52.vercel.app",
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0",
  });

  if (!parsed.success) {
    cachedPublicEnv = {
      NEXT_PUBLIC_APP_URL: "http://localhost:3001",
      NEXT_PUBLIC_CUSTOMER_WEB_URL: "https://fixora-wine.vercel.app",
      NEXT_PUBLIC_ADMIN_WEB_URL: "https://admin-nine-kappa-52.vercel.app",
      NEXT_PUBLIC_APP_VERSION: "1.0.0",
    };
    return cachedPublicEnv;
  }

  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
}

export function assertSessionSecret(): string {
  const env = getServerEnv();
  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) {
    throw new Error(
      "ADMIN_SESSION_SECRET must be configured with at least 32 characters."
    );
  }
  return env.ADMIN_SESSION_SECRET;
}
