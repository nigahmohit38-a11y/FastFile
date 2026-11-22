import { NextResponse } from "next/server";

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

const MAX_JSON_BYTES = 16 * 1024;

/**
 * Parses a small JSON request body, returning null when it isn't one.
 * Requiring an application/json content type forces a CORS preflight, which stops
 * other sites from posting to these routes with a plain HTML form (login CSRF).
 */
export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_JSON_BYTES) return null;

  try {
    return await request.json();
  } catch {
    return null;
  }
}
