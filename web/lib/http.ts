import { NextResponse } from "next/server";
import { DomainError } from "./types";

/* ---------------- CORS ----------------
 * The extension creates receipts from a chrome-extension:// origin; the
 * receipt page itself is same-origin. Configured web origins can be added
 * via ALLOWED_ORIGINS (comma-separated). Disallowed origins simply get no
 * Access-Control-Allow-Origin header, so browsers block the read.
 */
function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (origin.startsWith("chrome-extension://") || origin.startsWith("moz-extension://")) {
    return origin;
  }
  const configured = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return configured.includes(origin) ? origin : null;
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = allowedOrigin(req.headers.get("origin"));
  if (!origin) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function preflight(req: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export function json(req: Request, body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: corsHeaders(req) });
}

export function errorResponse(req: Request, e: unknown): NextResponse {
  if (e instanceof DomainError) {
    return json(req, { error: e.code, message: e.message }, e.status);
  }
  // Never echo internals (or anything token-shaped) to the client.
  console.error("ringlater-web: unhandled API error", e instanceof Error ? e.name : "unknown");
  return json(req, { error: "internal", message: "Something went wrong." }, 500);
}

/* ---------------- rate limiting ----------------
 * Basic in-memory fixed-window limiter, per IP. Caveat: on serverless
 * (Vercel) each instance has its own counter and counters reset on cold
 * start, so this blunts casual abuse only. For real limits move this to a
 * shared store (Upstash Redis / Vercel KV) — see README.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export function rateLimit(req: Request, bucket: string, limit: number, windowMs: number): boolean {
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  const entry = windows.get(key);
  if (!entry || now > entry.resetAt) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function baseUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (configured) return configured;
  return new URL(req.url).origin;
}
