import { checkChallenge, DEFAULT_PREFS, makePrefsToken, requireEmail, validEmail } from "@/lib/email";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "email-verify", 10, 15 * 60 * 1000)) throw new DomainError(429, "rate_limited", "Too many attempts. Request a new code.");
    requireEmail();
    const body = await req.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    const code = String(body?.code || "").trim();
    if (!validEmail(email) || !/^\d{6}$/.test(code) || !checkChallenge(email, code, String(body?.challenge || "")))
      throw new DomainError(400, "bad_code", "That code did not match or has expired. Request a new one.");
    const prefs = { ...DEFAULT_PREFS, ...(body?.prefs || {}) };
    return json(req, { ok: true, email, prefs, token: makePrefsToken(email, prefs) });
  } catch (e) { return errorResponse(req, e); }
}
