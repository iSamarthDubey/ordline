import createClient, { type Middleware } from "openapi-fetch";
import { getByokHeaders } from "@/lib/api/byok";
import type { paths as AiPaths } from "@/types/generated/ai-api";
import type { paths as ApiPaths } from "@/types/generated/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const byokMiddleware: Middleware = {
  onRequest({ request }) {
    const extra = getByokHeaders();
    for (const [key, value] of Object.entries(extra)) {
      request.headers.set(key, value);
    }
    return request;
  },
};

// Auth is disabled for local workspace mode: no session refresh or redirect.
const sessionRefreshMiddleware: Middleware = {
  async onRequest({ request }) {
    return request;
  },
};

export function createCoreApiClient() {
  const baseUrl =
    typeof window === "undefined"
      ? "http://localhost/api/core"
      : `${window.location.origin}/api/core`;
  const client = createClient<ApiPaths>({ baseUrl, credentials: "same-origin" });
  client.use(byokMiddleware);
  client.use(sessionRefreshMiddleware);
  return client;
}

export function createAiApiClient() {
  const baseUrl =
    typeof window === "undefined"
      ? "http://localhost/api/ai"
      : `${window.location.origin}/api/ai`;
  const client = createClient<AiPaths>({ baseUrl, credentials: "same-origin" });
  client.use(byokMiddleware);
  client.use(sessionRefreshMiddleware);
  return client;
}

export const coreApi = createCoreApiClient();
export const aiApi = createAiApiClient();

function extractErrorDetails(error: unknown): { message: string; code?: string } {
  if (!error || typeof error !== "object") return { message: "Request failed." };
  const record = error as Record<string, unknown>;
  const detail = record.detail;
  if (Array.isArray(detail)) {
    const joined = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item && typeof item.msg === "string"
          ? item.msg
          : "Invalid input value",
      )
      .join("; ");
    return { message: joined || "Validation failed." };
  }
  if (detail && typeof detail === "object") {
    const obj = detail as Record<string, unknown>;
    return {
      message: typeof obj.message === "string" ? obj.message : "Request failed.",
      code: typeof obj.code === "string" ? obj.code : undefined,
    };
  }
  return {
    message:
      typeof record.message === "string"
        ? record.message
        : typeof record.error === "string"
          ? record.error
          : "Request failed.",
  };
}

export function unwrapApi<T, E>(
  result: Promise<{ data?: T; error?: E; response: Response }>,
): Promise<T> {
  return result.then(({ data, error, response }) => {
    if (response.ok && data !== undefined) return data;
    const { message, code } = extractErrorDetails(error);
    throw new ApiError(message || response.statusText || "Request failed.", response.status, code);
  });
}
