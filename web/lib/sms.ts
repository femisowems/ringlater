import type { ActionKind, Actor, ReceiptRecord } from "./types";

/**
 * Notification previews: the human SMS copy the *other* side would receive.
 * SMS sending itself is NOT implemented here — this is the hook point where a
 * provider (e.g. Twilio) would later be wired in; see README "SMS hook".
 *
 * The other side's own manage link is never embedded: the actor performing an
 * action must not learn the other side's token. Previews therefore carry the
 * literal placeholder "Manage: <their link>", which the eventual sender
 * replaces with that side's own link at send time.
 *
 * Voice rules from docs/SMS-TEMPLATES.md: plain ASCII, who first, ref last.
 */

export function fmtWhenUtc(iso: string): string {
  const d = new Date(iso);
  const s = d.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return `${s} UTC`;
}

function actorName(receipt: ReceiptRecord, actor: Actor): string {
  if (actor === "caller") return receipt.callerName ?? receipt.callerMobile ?? "Your caller";
  return receipt.recipientLabel ?? receipt.recipientNumber;
}

export function notificationPreview(
  receipt: ReceiptRecord,
  actor: Actor,
  action: ActionKind,
  opts: { oldScheduledFor?: string } = {},
): string {
  const who = actorName(receipt, actor);
  const when = fmtWhenUtc(receipt.scheduledFor);
  const re = receipt.reason ? ` Re: ${receipt.reason}.` : "";
  const tail = ` Manage: <their link> (ref ${receipt.ref}).`;

  switch (action) {
    case "confirm":
      return `Good news - ${who} confirmed your call ${when}.${re}${tail}`;
    case "reschedule": {
      const old = opts.oldScheduledFor ? ` instead of ${fmtWhenUtc(opts.oldScheduledFor)}` : "";
      return `Hi, it's ${who} - can we move our call to ${when}${old}?${re}${tail}`;
    }
    case "cancel": {
      const why = receipt.cancelReason ? ` ${receipt.cancelReason}.` : "";
      return `Hi, it's ${who} - I need to cancel our call ${when}. Sorry about that.${why}${tail}`;
    }
    case "edit": {
      const detail = receipt.detail ? ` Note: ${receipt.detail}.` : "";
      const callback =
        actor === "caller" && receipt.callerMobile
          ? ` Please use this number for our call: ${receipt.callerMobile}.`
          : "";
      return `Hi, it's ${who} - updated our call ${when}.${detail}${callback}${tail}`;
    }
  }
}

/* ---------------- Real SMS sending (v0.9.0, Twilio, env-gated) ----------------
 * Honest floor: without TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN +
 * TWILIO_FROM_NUMBER (+ SMS_SEND_TOKEN guarding the public send endpoint)
 * every send answers 503 setup-required and nothing is faked. Consent is
 * enforced by callers (consent:true) and STOP opt-outs are honoured here.
 * Opt-out/delivery state is in-memory per instance — see web/README for the
 * production persistence note (Twilio also blocks STOPped numbers itself).
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { DomainError } from "./types";

export type SmsType = "receipt" | "reminder" | "rescheduled" | "cancelled" | "call-now" | "test";
export function smsConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);
}
export function smsSendGuardConfigured(): boolean { return Boolean(process.env.SMS_SEND_TOKEN); }
export function requireSms(): void {
  if (!smsConfigured()) throw new DomainError(503, "setup-required",
    "SMS is not set up yet: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER must be configured on the server. Nothing was sent — use \"Text it\" instead.");
}
export function checkSmsSendToken(presented: string | null): void {
  const expected = process.env.SMS_SEND_TOKEN;
  if (!expected) throw new DomainError(503, "setup-required",
    "SMS sending is locked: set SMS_SEND_TOKEN on the server and paste it in RingLater Options > SMS. Nothing was sent.");
  const a = Buffer.from(String(presented ?? "")), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    throw new DomainError(401, "unauthorized", "SMS send token does not match. Nothing was sent.");
}
export function normalizePhone(v: string): string {
  const raw = String(v || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return "+" + digits;
  if (digits.length === 10) return "+1" + digits; // NANP default (CA/US)
  if (digits.length === 11 && digits.startsWith("1")) return "+" + digits;
  return digits ? "+" + digits : "";
}
const hashPhone = (p: string) => createHash("sha256").update(normalizePhone(p)).digest("hex");
const g = globalThis as unknown as { __rlSmsOptOut?: Set<string>; __rlSmsDelivery?: Map<string, { status: string; at: string; to: string }> };
const optOuts: Set<string> = g.__rlSmsOptOut ?? (g.__rlSmsOptOut = new Set());
const delivery: Map<string, { status: string; at: string; to: string }> = g.__rlSmsDelivery ?? (g.__rlSmsDelivery = new Map());
export function isOptedOut(phone: string): boolean { return optOuts.has(hashPhone(phone)); }
export function recordOptOut(phone: string): void { optOuts.add(hashPhone(phone)); }
export function recordOptIn(phone: string): void { optOuts.delete(hashPhone(phone)); }
export function recordDelivery(sid: string, status: string, to: string): void {
  delivery.set(sid, { status, at: new Date().toISOString(), to: normalizePhone(to) });
}
export function getDelivery(sid: string) { return delivery.get(sid) ?? null; }
export function __resetSmsStateForTests(): void { optOuts.clear(); delivery.clear(); }

export interface SmsReceiptFields {
  ref?: string; display?: string; number?: string; when?: string;
  reason?: string; detail?: string; manageUrl?: string; host?: string;
}
export function renderSms(type: SmsType, r: SmsReceiptFields): string {
  const who = r.display || r.number || "your call";
  const when = r.when ? ` ${r.when}` : "";
  const re = r.reason ? ` Re: ${r.reason}.` : "";
  const manage = r.manageUrl && /^https:\/\//.test(r.manageUrl) ? ` Manage: ${r.manageUrl}` : "";
  const ref = r.ref ? ` (ref ${r.ref})` : "";
  const stop = " Reply STOP to opt out.";
  switch (type) {
    case "test": return `RingLater test text - SMS receipts are working.${stop}`;
    case "reminder": return `RingLater reminder: call ${who}${when} (in about 5 min).${re}${manage}${ref}${stop}`;
    case "rescheduled": return `RingLater: your call with ${who} moved to${when}.${re}${manage}${ref}${stop}`;
    case "cancelled": return `RingLater: your call with ${who}${when} was cancelled.${manage}${ref}${stop}`;
    case "call-now": return `RingLater proof: you called ${who}${when}.${re}${manage}${ref}${stop}`;
    default: return `RingLater: call ${who}${when} is booked.${re}${manage}${ref}${stop}`;
  }
}
export async function sendSms(toRaw: string, type: SmsType, r: SmsReceiptFields,
  fetchFn: typeof fetch = fetch): Promise<{ sid: string; status: string; to: string }> {
  requireSms();
  const to = normalizePhone(toRaw);
  if (!/^\+\d{7,15}$/.test(to)) throw new DomainError(400, "invalid", "Destination must be a valid phone number.");
  if (isOptedOut(to)) throw new DomainError(403, "opted_out", "That number replied STOP and is opted out. Nothing was sent.");
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const body = new URLSearchParams({ To: to, From: process.env.TWILIO_FROM_NUMBER!, Body: renderSms(type, r) });
  const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (base) body.set("StatusCallback", `${base}/api/sms/webhook`);
  const res = await fetchFn(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const j = (await res.json().catch(() => ({}))) as { sid?: string; status?: string; message?: string };
  if (!res.ok || !j.sid) throw new DomainError(502, "send_failed", `SMS provider returned HTTP ${res.status}. Nothing was sent.`);
  recordDelivery(j.sid, j.status || "queued", to);
  return { sid: j.sid, status: j.status || "queued", to };
}
/** Twilio webhook signature: HMAC-SHA1(authToken, url + sorted key+value). */
export function validTwilioSignature(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const expected = createHmac("sha1", token).update(data).digest("base64");
  const a = Buffer.from(signature), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const STOP_WORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];
export const START_WORDS = ["START", "YES", "UNSTOP"];
