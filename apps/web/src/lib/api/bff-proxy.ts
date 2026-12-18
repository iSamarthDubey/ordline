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

function sanitizeUpstreamUrl(baseUrl: string, pathSegments: string[], search: string): URL {
  const joined = pathSegments
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const target = new URL(joined, base);
  target.search = search;
  return target;
}

export async function forwardBffRequest(
  request: Request,
  baseUrl: string,
  pathSegments: string[],
  bearerToken?: string,
): Promise<Response> {
  if (!pathSegments.length) {
    return NextResponse.json({ detail: "Missing upstream path." }, { status: 400 });
  }
  const incomingUrl = new URL(request.url);
  const upstreamUrl = sanitizeUpstreamUrl(baseUrl, pathSegments, incomingUrl.search);

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  if (bearerToken) {
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    });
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
