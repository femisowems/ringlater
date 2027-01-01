
import { NextResponse } from "next/server";
import { baseUrl, rateLimit } from "@/lib/http";
import { createReceiptFromBody } from "@/lib/create-receipt";
import { BUSINESS_ID_PATTERN } from "@/lib/business";
import { sendSms, smsConfigured } from "@/lib/sms";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
// Embed runs on arbitrary business sites, so CORS is open for THIS route only.
// Abuse floor: rate limit + validation + consent-gated SMS. Receipts are
// tagged host="business:<id>" for the business queue.
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" };
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: cors }); }
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "embed-create", 20, 10 * 60 * 1000))
      throw new DomainError(429, "rate_limited", "Too many requests. Try again later.");
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.business !== "string" || !BUSINESS_ID_PATTERN.test(body.business))
      throw new DomainError(400, "invalid", "data-business id is missing or invalid.");
    const { receipt, manageUrl, callerManageUrl } = await createReceiptFromBody(
      { ...body, host: `business:${body.business}` }, baseUrl(req));
    // Optional automatic SMS to the caller — only with explicit consent.
    let sms: string = "not-requested";
    if (body.smsConsent === true && receipt.callerMobile) {
      if (!smsConfigured()) sms = "setup-required";
      else {
        try { await sendSms(receipt.callerMobile, receipt.kind === "call-now" ? "call-now" : "receipt",
          { ref: receipt.ref, display: receipt.recipientLabel || receipt.recipientNumber,
            when: new Date(receipt.scheduledFor).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}),
            reason: receipt.reason ?? undefined, manageUrl: callerManageUrl }); sms = "sent"; }
        catch { sms = "failed"; }
      }
    }
    return NextResponse.json({ ref: receipt.ref, status: receipt.status, manageUrl, callerManageUrl, sms },
      { status: 201, headers: cors });
  } catch (e) {
    const d = e instanceof DomainError ? e : new DomainError(500, "internal", "Something went wrong.");
    return NextResponse.json({ error: d.code, message: d.message }, { status: d.status, headers: cors });
  }
}
