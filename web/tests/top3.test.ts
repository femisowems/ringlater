import { afterEach, describe, expect, it, vi } from "vitest";
import { buildIcs, googleCalendarUrl, outlookCalendarUrl, receiptCalendarEvent } from "@/lib/calendar";
import { makeBusinessToken, readBusinessToken, embedSnippet } from "@/lib/business";
import { __resetSmsStateForTests, checkSmsSendToken, isOptedOut, normalizePhone, recordOptOut, renderSms, requireSms, sendSms, smsConfigured, validTwilioSignature } from "@/lib/sms";
import { createHmac } from "node:crypto";
afterEach(() => { for (const k of ["TWILIO_ACCOUNT_SID","TWILIO_AUTH_TOKEN","TWILIO_FROM_NUMBER","SMS_SEND_TOKEN","BUSINESS_TOKEN_SECRET","EMAIL_TOKEN_SECRET"]) delete process.env[k];
  __resetSmsStateForTests(); vi.restoreAllMocks(); });
const R = { ref: "RL-AB23", recipientLabel: "NorthPeak", recipientNumber: "+14035550148",
  scheduledFor: "2027-02-02T19:00:00.000Z", reason: "Quote", status: "scheduled" };
describe("calendar", () => {
  it("ics stable UID, alarm, cancelled method", () => {
    const ics = buildIcs(receiptCalendarEvent(R, "https://ringlater.starterdev.com/r/RL-AB23?t=x"));
    expect(ics).toContain("UID:ringlater-RL-AB23@ringlater.starterdev.com");
    expect(ics).toContain("DTSTART:20270202T190000Z"); expect(ics).toContain("TRIGGER:-PT5M");
    expect(buildIcs(receiptCalendarEvent({ ...R, status: "cancelled" }))).toContain("METHOD:CANCEL");
  });
  it("google/outlook links carry title+dates", () => {
    expect(googleCalendarUrl(receiptCalendarEvent(R))).toContain("calendar.google.com");
    expect(googleCalendarUrl(receiptCalendarEvent(R))).toContain("20270202T190000Z");
    expect(outlookCalendarUrl(receiptCalendarEvent(R))).toContain("outlook.live.com");
  });
});
describe("business token", () => {
  it("round-trips, wrong id/tamper fails, snippet shape", () => {
    process.env.BUSINESS_TOKEN_SECRET = "test-secret";
    const t = makeBusinessToken({ id: "northpeak", name: "NorthPeak", number: "+14035550148", hours: "Mon-Sat 8-6" });
    expect(readBusinessToken(t, "northpeak")?.name).toBe("NorthPeak");
    expect(readBusinessToken(t, "other")).toBeNull();
    expect(readBusinessToken(t + "x", "northpeak")).toBeNull();
    expect(embedSnippet("https://ringlater.starterdev.com", { id: "northpeak", name: "NorthPeak" }))
      .toContain('data-business="northpeak"');
  });
  it("honest 503 without secret", () => {
    expect(() => makeBusinessToken({ id: "x1", name: "X", number: "+1" })).toThrowError(/not set up yet/);
  });
});
describe("sms gating + templates", () => {
  it("503 without Twilio env; send token guard", () => {
    expect(smsConfigured()).toBe(false);
    expect(() => requireSms()).toThrowError(/not set up yet/);
    expect(() => checkSmsSendToken("x")).toThrowError(/SMS_SEND_TOKEN/);
    process.env.SMS_SEND_TOKEN = "guard";
    expect(() => checkSmsSendToken("nope")).toThrowError(/does not match/);
    expect(() => checkSmsSendToken("guard")).not.toThrow();
  });
  it("templates carry manage/ref/STOP; phone normalization", () => {
    const body = renderSms("receipt", { ref: "RL-AB23", display: "NorthPeak", when: "Tue 2 PM", manageUrl: "https://ringlater.starterdev.com/r/RL-AB23?t=x" });
    expect(body).toContain("RL-AB23"); expect(body).toContain("Reply STOP");
    expect(normalizePhone("(403) 555-0148")).toBe("+14035550148");
  });
  it("send via Twilio shape (mocked), STOP blocks", async () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtest"; process.env.TWILIO_AUTH_TOKEN = "tok"; process.env.TWILIO_FROM_NUMBER = "+14035550100";
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ sid: "SM1", status: "queued" }), { status: 201 })) as unknown as typeof fetch;
    const out = await sendSms("(403) 555-0148", "test", {}, fetchFn);
    expect(out.sid).toBe("SM1");
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(init.body)).toContain("To=%2B14035550148");
    recordOptOut("+14035550148"); expect(isOptedOut("(403) 555-0148")).toBe(true);
    await expect(sendSms("+14035550148", "test", {}, fetchFn)).rejects.toThrowError(/STOP/);
  });
  it("twilio signature verifies", () => {
    process.env.TWILIO_AUTH_TOKEN = "tok";
    const url = "https://ringlater.starterdev.com/api/sms/webhook";
    const params = { From: "+14035550148", Body: "STOP" };
    const sig = createHmac("sha1", "tok").update(url + "BodySTOPFrom+14035550148").digest("base64");
    expect(validTwilioSignature(url, params, sig)).toBe(true);
    expect(validTwilioSignature(url, params, "bad")).toBe(false);
  });
});
