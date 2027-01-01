import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { DomainError } from "./types";
import { googleCalendarUrl, outlookCalendarUrl, receiptCalendarEvent } from "./calendar";

/* Email receipts (v0.8.0). Stateless by design: no new DB tables, so a
   deploy never waits on a migration. Verification challenges and the
   preferences capability are HMAC-signed tokens; the signing key is
   EMAIL_TOKEN_SECRET, falling back to RESEND_API_KEY (server-only env,
   never exposed). Sending is Resend, env-gated: without RESEND_API_KEY +
   EMAIL_FROM every endpoint answers an honest 503 setup-required and
   nothing is faked as sent. */
export type EmailType = "receipt" | "reminder" | "rescheduled" | "cancelled" | "call-now" | "test" | "verify";
export interface EmailPrefs { receipts: boolean; reminders: boolean; changes: boolean }
export const DEFAULT_PREFS: EmailPrefs = { receipts: true, reminders: true, changes: true };

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}
export function requireEmail(): void {
  if (!emailConfigured()) throw new DomainError(503, "setup-required",
    "Email is not set up yet: RESEND_API_KEY and EMAIL_FROM must be configured on the server. Nothing was sent.");
}
function secret(): string {
  const s = process.env.EMAIL_TOKEN_SECRET || process.env.RESEND_API_KEY;
  if (!s) throw new DomainError(503, "setup-required", "Email is not set up yet. Nothing was sent.");
  return s;
}
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function sign(payload: Record<string, unknown>): string {
  const body = b64(payload);
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function unsign<T>(token: string): T | null {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(body, "base64url").toString()) as T; } catch { return null; }
}
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.length <= 254;

export function makeChallenge(email: string): { code: string; challenge: string } {
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const codeHash = createHmac("sha256", secret()).update(`${email.toLowerCase()}:${code}`).digest("hex");
  return { code, challenge: sign({ k: "verify", email: email.toLowerCase(), codeHash, exp: Date.now() + 15 * 60 * 1000 }) };
}
export function checkChallenge(email: string, code: string, challenge: string): boolean {
  const p = unsign<{ k: string; email: string; codeHash: string; exp: number }>(challenge);
  if (!p || p.k !== "verify" || p.email !== email.toLowerCase() || p.exp < Date.now()) return false;
  const presented = createHmac("sha256", secret()).update(`${email.toLowerCase()}:${code}`).digest("hex");
  const a = Buffer.from(presented), b = Buffer.from(p.codeHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function makePrefsToken(email: string, prefs: EmailPrefs): string {
  return sign({ k: "prefs", email: email.toLowerCase(), prefs, exp: Date.now() + 365 * 24 * 3600 * 1000 });
}
export function readPrefsToken(token: string): { email: string; prefs: EmailPrefs } | null {
  const p = unsign<{ k: string; email: string; prefs: EmailPrefs; exp: number }>(token);
  if (!p || p.k !== "prefs" || p.exp < Date.now() || !validEmail(p.email)) return null;
  return { email: p.email, prefs: { ...DEFAULT_PREFS, ...p.prefs } };
}
export function prefAllows(prefs: EmailPrefs, type: EmailType): boolean {
  if (type === "receipt" || type === "call-now") return prefs.receipts;
  if (type === "reminder") return prefs.reminders;
  if (type === "rescheduled" || type === "cancelled") return prefs.changes;
  return true; // test + verify are explicit user actions
}

export interface EmailReceiptFields {
  ref?: string; display?: string; number?: string; when?: string;
  reason?: string; detail?: string; manageUrl?: string; host?: string;
  startIso?: string;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const TITLES: Record<EmailType, string> = {
  receipt: "Your RingLater receipt", reminder: "RingLater reminder: call soon",
  rescheduled: "Your RingLater call moved", cancelled: "Your RingLater call was cancelled",
  "call-now": "Your RingLater call-now proof", test: "RingLater test email",
  verify: "Your RingLater verification code",
};
export function renderEmail(type: EmailType, r: EmailReceiptFields, extra: { code?: string } = {}): { subject: string; html: string; text: string } {
  const title = TITLES[type];
  const lines: string[] = [];
  if (type === "verify") lines.push(`Your verification code is ${extra.code ?? ""}. It expires in 15 minutes. If you did not ask for this, ignore this email.`);
  else if (type === "test") lines.push("Email receipts are working. This is the test message from RingLater Options.");
  else {
    if (r.display) lines.push(`Call: ${r.display}${r.host ? ` (via ${r.host})` : ""}`);
    if (r.when) lines.push(`When: ${r.when}`);
    if (r.reason || r.detail) lines.push(`Re: ${[r.reason, r.detail].filter(Boolean).join(" - ")}`);
    if (r.ref) lines.push(`Reference: ${r.ref}`);
    if (type === "reminder") lines.push("Reminder: this call is coming up in about 5 minutes.");
    if (type === "cancelled") lines.push("This call was cancelled from the manage page.");
    if (type === "rescheduled") lines.push("The time above is the new time from the manage page.");
  }
  const manage = r.manageUrl && /^https:\/\//.test(r.manageUrl) ? r.manageUrl : "";
  const calEvent = r.ref && r.startIso && !Number.isNaN(Date.parse(r.startIso))
    ? receiptCalendarEvent({ ref: r.ref, recipientLabel: r.display, recipientNumber: r.number || "", scheduledFor: r.startIso, reason: r.reason, detail: r.detail }, manage || undefined) : null;
  const gcal = calEvent ? googleCalendarUrl(calEvent) : "";
  const ocal = calEvent ? outlookCalendarUrl(calEvent) : "";
  let ics = "";
  if (calEvent && manage) { try { const u = new URL(manage); ics = `${u.origin}/api/calendar/${r.ref}?t=${u.searchParams.get("t") || ""}`; } catch { ics = ""; } }
  const call = r.number && /^[+\d]+$/.test(r.number) ? `tel:${r.number}` : "";
  const text = [title, "", ...lines, ...(manage ? ["", `Manage: ${manage}`] : []),
    ...(gcal ? [`Add to Google Calendar: ${gcal}`, `Add to Outlook: ${ocal}`, ...(ics ? [`Download .ics: ${ics}`] : [])] : []), "",
    "Manage email preferences (pause or remove) in RingLater Options > Email receipts.",
    "Sent by RingLater, built by StarterDev. ringlater.starterdev.com"].join("\n");
  const btn = (href: string, label: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:12px 20px;border-radius:11px;text-decoration:none;font-weight:700;margin:0 8px 8px 0;${primary ? "background:#0f766e;color:#fff" : "border:1px solid #d7e2de;color:#14201d"}">${label}</a>`;
  const html = `<!doctype html><html><body style="margin:0;background:#eef6f3;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#14201d">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#fff;border:1px solid #d7e2de;border-radius:18px;padding:26px">
<div style="font-size:20px;font-weight:800">Ring<span style="color:#0f766e">Later</span></div>
<p style="color:#5b6f6a;margin:2px 0 18px">Tap a number. Pick when it rings.</p>
<h1 style="font-size:21px;margin:0 0 12px">${esc(title)}</h1>
${lines.map((l) => `<p style="font-size:15px;line-height:1.55;margin:0 0 8px">${esc(l)}</p>`).join("")}
<div style="margin-top:16px">${manage ? btn(manage, "Manage this call", true) : ""}${call ? btn(call, "Call now", !manage) : ""}</div>
${gcal ? `<div>${btn(gcal, "Google Calendar", false)}${btn(ocal, "Outlook", false)}${ics ? btn(ics, "Download .ics", false) : ""}</div>` : ""}
</div>
<p style="color:#5b6f6a;font-size:12.5px;line-height:1.5;padding:14px 6px">Manage email preferences (pause or remove) in RingLater Options &gt; Email receipts.<br>Sent by RingLater, built by StarterDev · ringlater.starterdev.com</p>
</div></body></html>`;
  return { subject: r.ref && type !== "verify" && type !== "test" ? `${title} (${r.ref})` : title, html, text };
}

export async function sendEmail(to: string, type: EmailType, r: EmailReceiptFields, extra: { code?: string } = {}): Promise<void> {
  requireEmail();
  const { subject, html, text } = renderEmail(type, r, extra);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, text }),
  });
  if (!res.ok) throw new DomainError(502, "send_failed", `Email provider returned HTTP ${res.status}. Nothing was sent.`);
}
