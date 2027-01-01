
import { NextResponse } from "next/server";
import { baseUrl } from "@/lib/http";
import { recordDelivery, recordOptIn, recordOptOut, validTwilioSignature, STOP_WORDS, START_WORDS } from "@/lib/sms";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
// Twilio inbound (STOP/START) + delivery status callbacks. Signature-checked
// when TWILIO_AUTH_TOKEN is set; replies are empty TwiML (Twilio sends its
// own STOP confirmation).
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const params: Record<string, string> = {};
  if (form) form.forEach((v, k) => { params[k] = String(v); });
  if (process.env.TWILIO_AUTH_TOKEN) {
    const url = `${baseUrl(req)}/api/sms/webhook`;
    if (!validTwilioSignature(url, params, req.headers.get("x-twilio-signature")))
      return new NextResponse("invalid signature", { status: 403 });
  }
  const from = params.From || "", body = (params.Body || "").trim().toUpperCase();
  if (from && STOP_WORDS.includes(body)) recordOptOut(from);
  else if (from && START_WORDS.includes(body)) recordOptIn(from);
  if (params.MessageSid && params.MessageStatus)
    recordDelivery(params.MessageSid, params.MessageStatus, params.To || "");
  return new NextResponse('<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    { headers: { "Content-Type": "text/xml" } });
}
