
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { checkSmsSendToken, sendSms, type SmsType } from "@/lib/sms";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
const TYPES = ["receipt","reminder","rescheduled","cancelled","call-now","test"];
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "sms-send", 30, 10 * 60 * 1000))
      throw new DomainError(429, "rate_limited", "Too many texts. Try again later.");
    checkSmsSendToken(req.headers.get("x-ringlater-sms-token"));
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || body.consent !== true)
      throw new DomainError(400, "consent_required", "SMS needs explicit consent (consent:true). Nothing was sent.");
    if (typeof body.to !== "string" || !TYPES.includes(String(body.type)))
      throw new DomainError(400, "invalid", "to and a valid type are required.");
    const receipt = (body.receipt && typeof body.receipt === "object") ? body.receipt as Record<string,string> : {};
    const out = await sendSms(body.to, body.type as SmsType, receipt);
    return json(req, { ok: true, sid: out.sid, status: out.status });
  } catch (e) { return errorResponse(req, e); }
}
