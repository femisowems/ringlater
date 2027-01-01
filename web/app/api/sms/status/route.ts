
import { errorResponse, json } from "@/lib/http";
import { smsConfigured, smsSendGuardConfigured } from "@/lib/sms";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try { return json(req, { configured: smsConfigured(), sendGuardConfigured: smsSendGuardConfigured(),
    provider: "twilio", message: smsConfigured()
      ? "SMS sending is configured."
      : "SMS is not set up yet: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER and SMS_SEND_TOKEN must be configured. Nothing is sent automatically — \"Text it\" still works." });
  } catch (e) { return errorResponse(req, e); }
}
