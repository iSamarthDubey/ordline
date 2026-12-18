import { forwardBffRequest } from "@/lib/api/bff-proxy";

const CORE_API_URL = process.env.CORE_API_URL ?? process.env.API_URL ?? "http://127.0.0.1:8000";
const CORE_API_TOKEN = process.env.CORE_API_TOKEN ?? process.env.API_TOKEN ?? process.env.API_AUTH_TOKEN;

type RouteContext = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  return forwardBffRequest(request, CORE_API_URL, path, CORE_API_TOKEN);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
