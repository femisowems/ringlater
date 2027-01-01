import { makeChallenge, requireEmail, sendEmail, validEmail } from "@/lib/email";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "email-start", 5, 15 * 60 * 1000)) throw new DomainError(429, "rate_limited", "Too many codes requested. Wait a few minutes.");
    requireEmail();
    const body = await req.json().catch(() => null);
    const email = String(body?.email || "").trim().toLowerCase();
    if (!validEmail(email)) throw new DomainError(400, "invalid_email", "Enter a valid email address.");
    const { code, challenge } = makeChallenge(email);
    await sendEmail(email, "verify", {}, { code });
    return json(req, { ok: true, challenge, message: "Code sent. It expires in 15 minutes." });
  } catch (e) { return errorResponse(req, e); }
}
