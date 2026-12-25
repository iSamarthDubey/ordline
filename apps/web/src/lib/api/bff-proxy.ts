import { NextResponse } from "next/server";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "expect",
]);

const SESSION_COOKIE_PREFIXES = ["ordline_"];

function sanitizeUpstreamUrl(baseUrl: string, pathSegments: string[], search: string): URL {
  const joined = pathSegments.map((segment) => encodeURIComponent(segment)).join("/");
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const target = new URL(joined, base);
  target.search = search;
  return target;
}

function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

function sessionCookieHeader(request: Request): string | null {
  const raw = request.headers.get("cookie");
  if (!raw) return null;
  const values = raw
    .split(";")
    .map((part) => part.trim())
    .filter((part) =>
      SESSION_COOKIE_PREFIXES.some((prefix) => part.toLowerCase().startsWith(prefix)),
    );
  return values.length ? values.join("; ") : null;
}

export async function forwardBffRequest(
  request: Request,
  baseUrl: string,
  pathSegments: string[],
  serviceToken?: string,
): Promise<Response> {
  if (!pathSegments.length) {
    return NextResponse.json({ detail: "Missing upstream path." }, { status: 400 });
  }
  if (request.method !== "GET" && request.method !== "HEAD" && isCrossOrigin(request)) {
    return NextResponse.json({ detail: "Cross-origin request rejected." }, { status: 403 });
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = sanitizeUpstreamUrl(baseUrl, pathSegments, incomingUrl.search);

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) return;
    // Clients never authenticate with a shared service token through the BFF.
    if (lower === "authorization" || lower === "cookie" || lower === "origin") return;
    if (lower.startsWith("x-") && !lower.startsWith("x-ordline-")) {
      headers.set(key, value);
    } else if (!lower.startsWith("x-")) {
      headers.set(key, value);
    }
  });
  const cookie = sessionCookieHeader(request);
  if (cookie) headers.set("Cookie", cookie);
  if (serviceToken) headers.set("Authorization", `Bearer ${serviceToken}`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase()) && key.toLowerCase() !== "set-cookie") {
        responseHeaders.set(key, value);
      }
    });
    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : [upstream.headers.get("set-cookie")].filter((v): v is string => Boolean(v));
    for (const value of setCookies) {
      responseHeaders.append("Set-Cookie", value);
    }
    responseHeaders.set("Cache-Control", "private, no-store");

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Upstream service unreachable.";
    return NextResponse.json({ detail }, { status: 502 });
  }
}
