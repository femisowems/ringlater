
import { baseUrl, errorResponse, json, rateLimit } from "@/lib/http";
import { BUSINESS_ID_PATTERN, embedSnippet, makeBusinessToken } from "@/lib/business";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
// Mints a dashboard link. Guarded by BUSINESS_ADMIN_TOKEN when set; without
// a signing secret makeBusinessToken throws honest 503 setup-required.
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "business-token", 10, 10 * 60 * 1000))
      throw new DomainError(429, "rate_limited", "Too many requests.");
    const admin = process.env.BUSINESS_ADMIN_TOKEN;
    if (admin && req.headers.get("x-ringlater-admin-token") !== admin)
      throw new DomainError(401, "unauthorized", "Admin token required.");
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || typeof b.id !== "string" || !BUSINESS_ID_PATTERN.test(b.id) ||
        typeof b.name !== "string" || !b.name.trim() || typeof b.number !== "string")
      throw new DomainError(400, "invalid", "id (slug), name and number are required.");
    const profile = { id: b.id, name: b.name.trim().slice(0, 80), number: b.number.slice(0, 24),
      hours: typeof b.hours === "string" ? b.hours.slice(0, 120) : undefined,
      timezone: typeof b.timezone === "string" ? b.timezone.slice(0, 60) : undefined };
    const token = makeBusinessToken(profile);
    return json(req, { dashboardUrl: `${baseUrl(req)}/business/${profile.id}?t=${token}`,
      snippet: embedSnippet(baseUrl(req), profile) });
  } catch (e) { return errorResponse(req, e); }
}
