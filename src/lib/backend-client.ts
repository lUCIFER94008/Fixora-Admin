import { getServerEnv } from "@/config/env";

export class BackendApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status = 500, code?: string, details?: unknown) {
    super(message);
    this.name = "BackendApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface BackendRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  retries?: number;
}

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

export async function backendFetch<T>(
  path: string,
  options: BackendRequestOptions = {}
): Promise<T> {
  const {
    method = "GET",
    token,
    body,
    headers = {},
    timeoutMs = 15_000,
    signal,
    retries = method === "GET" ? 1 : 0,
  } = options;

  const { FIXORA_API_BASE_URL } = getServerEnv();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${FIXORA_API_BASE_URL}${normalizedPath}`;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onParentAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", onParentAbort, { once: true });
    }

    try {
      const requestHeaders: Record<string, string> = {
        Accept: "application/json",
        ...headers,
      };

      if (token) {
        requestHeaders.Authorization = `Bearer ${token}`;
      }
      if (body !== undefined) {
        requestHeaders["Content-Type"] = "application/json";
      }

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onParentAbort);

      const contentType = response.headers.get("content-type") || "";
      const isJson = contentType.includes("application/json");
      const payload = isJson
        ? await response.json().catch(() => null)
        : await response.text().catch(() => "");

      if (!response.ok) {
        const message =
          (payload &&
            typeof payload === "object" &&
            ("detail" in payload || "message" in payload) &&
            String(
              (payload as Record<string, unknown>).detail ??
                (payload as Record<string, unknown>).message
            )) ||
          `Backend responded with HTTP ${response.status}`;

        const code =
          payload && typeof payload === "object" && "code" in payload
            ? String((payload as Record<string, unknown>).code)
            : undefined;

        if (
          attempt < retries &&
          method === "GET" &&
          RETRYABLE_STATUSES.has(response.status)
        ) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }

        throw new BackendApiError(message, response.status, code, payload);
      }

      return payload as T;
    } catch (error) {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onParentAbort);
      lastError = error;

      if (error instanceof BackendApiError) {
        throw error;
      }

      const isAbort =
        error instanceof Error && error.name === "AbortError";

      if (attempt < retries && method === "GET" && !isAbort) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }

      throw new BackendApiError(
        isAbort
          ? "Backend request timed out."
          : "Unable to connect to FIXORA backend service.",
        503,
        "BACKEND_UNREACHABLE"
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new BackendApiError("Unknown backend request failure.", 500);
}
