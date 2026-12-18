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

export function createCoreApiClient() {
  const baseUrl =
    typeof window === "undefined"
      ? "http://localhost/api/core"
      : `${window.location.origin}/api/core`;
  const client = createClient<ApiPaths>({ baseUrl, credentials: "same-origin" });
  client.use(byokMiddleware);
  return client;
}

export function createAiApiClient() {
  const baseUrl =
    typeof window === "undefined"
      ? "http://localhost/api/ai"
      : `${window.location.origin}/api/ai`;
  const client = createClient<AiPaths>({ baseUrl, credentials: "same-origin" });
  client.use(byokMiddleware);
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
      typeof detail === "string"
        ? detail
        : typeof record.message === "string"
          ? record.message
          : "Request failed.",
  };
}

type WireResult<TData = unknown> = {
  data?: TData;
  error?: unknown;
  response: Response;
};

export async function unwrapApi<TData>(operation: Promise<WireResult<TData>>): Promise<TData> {
  const result = await operation;
  if (!result.response.ok) {
    const { message, code } = extractErrorDetails(result.error);
    throw new ApiError(message, result.response.status, code);
  }
  if (result.data === undefined || result.data === null) {
    throw new ApiError("Server returned an empty response.", 502);
  }
  return result.data;
}
