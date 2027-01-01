import { emailConfigured } from "@/lib/email";
import { json, preflight } from "@/lib/http";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request) {
  const configured = emailConfigured();
  return json(req, { configured, message: configured ? "Email sending is configured." :
    "Email is not set up yet: RESEND_API_KEY and EMAIL_FROM must be configured on the server." }, configured ? 200 : 503);
}
