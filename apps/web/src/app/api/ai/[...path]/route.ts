import { forwardBffRequest } from "@/lib/api/bff-proxy";

const AI_SERVICE_URL = process.env.AI_SERVICE_URL ?? "http://127.0.0.1:8001";
const AI_SERVICE_TOKEN = process.env.AI_SERVICE_TOKEN ?? process.env.AI_AUTH_TOKEN;

type RouteContext = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  return forwardBffRequest(request, AI_SERVICE_URL, path, AI_SERVICE_TOKEN);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
