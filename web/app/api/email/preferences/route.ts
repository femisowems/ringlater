import { makePrefsToken, readPrefsToken, requireEmail } from "@/lib/email";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "email-prefs", 30, 15 * 60 * 1000)) throw new DomainError(429, "rate_limited", "Too many requests.");
    requireEmail();
    const body = await req.json().catch(() => null);
    const current = readPrefsToken(String(body?.token || ""));
    if (!current) throw new DomainError(401, "bad_token", "Email verification has expired. Set it up again in Options.");
    const prefs = { receipts: !!body?.prefs?.receipts, reminders: !!body?.prefs?.reminders, changes: !!body?.prefs?.changes };
    return json(req, { ok: true, email: current.email, prefs, token: makePrefsToken(current.email, prefs) });
  } catch (e) { return errorResponse(req, e); }
}
