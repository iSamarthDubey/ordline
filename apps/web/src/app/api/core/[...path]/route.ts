import { forwardBffRequest } from "@/lib/api/bff-proxy";

const CORE_API_URL = process.env.CORE_API_URL ?? process.env.API_URL ?? "http://127.0.0.1:8000";

type RouteContext = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  // User SSO session cookies are forwarded; no shared service token on this path.
  return forwardBffRequest(request, CORE_API_URL, path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
