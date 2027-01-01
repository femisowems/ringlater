import { afterEach, describe, expect, it, vi } from "vitest";
import { checkChallenge, emailConfigured, makeChallenge, makePrefsToken, prefAllows, readPrefsToken, renderEmail, requireEmail } from "@/lib/email";

afterEach(() => { delete process.env.RESEND_API_KEY; delete process.env.EMAIL_FROM; delete process.env.EMAIL_TOKEN_SECRET; vi.restoreAllMocks(); });

describe("email setup gating", () => {
  it("honest 503 when Resend env missing", () => {
    expect(emailConfigured()).toBe(false);
    expect(() => requireEmail()).toThrowError(/not set up yet/);
  });
  it("configured when both env vars present", () => {
    process.env.RESEND_API_KEY = "test-key"; process.env.EMAIL_FROM = "RingLater <receipts@example.com>";
    expect(emailConfigured()).toBe(true);
  });
});
describe("verification + prefs tokens", () => {
  it("code verifies once shape, wrong code fails", () => {
    process.env.EMAIL_TOKEN_SECRET = "test-secret";
    const { code, challenge } = makeChallenge("a@example.com");
    expect(code).toMatch(/^\d{6}$/);
    expect(checkChallenge("a@example.com", code, challenge)).toBe(true);
    expect(checkChallenge("a@example.com", "000000" === code ? "111111" : "000000", challenge)).toBe(false);
    expect(checkChallenge("b@example.com", code, challenge)).toBe(false);
  });
  it("prefs token round-trips and tampering fails", () => {
    process.env.EMAIL_TOKEN_SECRET = "test-secret";
    const t = makePrefsToken("a@example.com", { receipts: true, reminders: false, changes: true });
    expect(readPrefsToken(t)?.prefs.reminders).toBe(false);
    expect(readPrefsToken(t + "x")).toBeNull();
  });
  it("pref gating per type", () => {
    const p = { receipts: true, reminders: false, changes: true };
    expect(prefAllows(p, "receipt")).toBe(true);
    expect(prefAllows(p, "reminder")).toBe(false);
    expect(prefAllows(p, "cancelled")).toBe(true);
    expect(prefAllows(p, "test")).toBe(true);
  });
});
describe("templates", () => {
  it("all five types render html+text with manage/call/footer", () => {
    for (const type of ["receipt", "reminder", "rescheduled", "cancelled", "call-now"] as const) {
      const e = renderEmail(type, { ref: "RL-AB23", display: "(403) 555-0148", number: "+14035550148", when: "Tue, Feb 2 at 2:00 PM", manageUrl: "https://ringlater.starterdev.com/r/RL-AB23?t=x" });
      expect(e.html).toContain("Manage this call");
      expect(e.html).toContain("Call now");
      expect(e.text).toContain("RL-AB23");
      expect(e.text).toContain("Options > Email receipts");
      expect(e.subject).toContain("RL-AB23");
    }
  });
  it("escapes fields", () => {
    const e = renderEmail("receipt", { display: "<script>", ref: "RL-AB23" });
    expect(e.html).not.toContain("<script>");
  });
});
