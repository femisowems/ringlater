import { prefAllows, readPrefsToken, requireEmail, sendEmail, validEmail, type EmailType } from "@/lib/email";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
const TYPES: EmailType[] = ["receipt", "reminder", "rescheduled", "cancelled", "call-now", "test"];
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "email-send", 60, 15 * 60 * 1000)) throw new DomainError(429, "rate_limited", "Too many emails. Try again later.");
    requireEmail();
    const body = await req.json().catch(() => null);
    const owner = readPrefsToken(String(body?.token || ""));
    if (!owner) throw new DomainError(401, "bad_token", "Email verification has expired. Set it up again in Options.");
    const type = body?.type as EmailType;
    if (!TYPES.includes(type)) throw new DomainError(400, "bad_type", "Unknown email type.");
    /* Also-email-them: only with explicit consent recorded by the sender. */
    let to = owner.email;
    if (body?.toThem) {
      const them = String(body.toThem).trim().toLowerCase();
      if (!validEmail(them)) throw new DomainError(400, "invalid_email", "Enter a valid email for them.");
      if (body.consent !== true) throw new DomainError(400, "consent_required", "Confirm they agreed to receive this email first.");
      to = them;
    } else if (!prefAllows(owner.prefs, type)) {
      return json(req, { ok: true, skipped: true, message: "That email type is turned off in preferences." });
    }
    const r = body?.receipt || {};
    const fields = {
      ref: /^RL-[A-Z0-9]{4}$/.test(r.ref || "") ? r.ref : undefined,
      display: String(r.display || "").slice(0, 40) || undefined,
      number: String(r.number || "").replace(/[^\d+]/g, "").slice(0, 20) || undefined,
      when: String(r.when || "").slice(0, 80) || undefined,
      reason: String(r.reason || "").slice(0, 60) || undefined,
      detail: String(r.detail || "").slice(0, 500) || undefined,
      host: String(r.host || "").slice(0, 253) || undefined,
      manageUrl: /^https:\/\//.test(r.manageUrl || "") ? String(r.manageUrl).slice(0, 500) : undefined,
    };
    await sendEmail(to, type, fields);
    return json(req, { ok: true, sentTo: to === owner.email ? "you" : "them" });
  } catch (e) { return errorResponse(req, e); }
}
