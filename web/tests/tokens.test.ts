import { describe, expect, it } from "vitest";
import { computeExpiry, generateToken, hashToken, isExpired, verifyToken } from "@/lib/tokens";

describe("tokens", () => {
  it("generates unguessable, unique base64url tokens (32 bytes)", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("stores only a SHA-256 hash and verifies timing-safely", () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
    expect(verifyToken(token, hash)).toBe(true);
    expect(verifyToken(generateToken(), hash)).toBe(false);
    expect(verifyToken("", hash)).toBe(false);
    expect(verifyToken(token, "")).toBe(false);
    expect(verifyToken(token, "short")).toBe(false);
  });
});

describe("expiry", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  it("scheduled receipts expire 7 days after the scheduled time", () => {
    const when = new Date("2027-01-02T15:00:00Z");
    expect(computeExpiry("scheduled", when, now).toISOString()).toBe("2027-01-09T15:00:00.000Z");
  });
  it("call-now receipts expire 7 days after creation", () => {
    expect(computeExpiry("call-now", now, now).toISOString()).toBe("2027-01-07T12:00:00.000Z");
  });
  it("isExpired flips after the deadline", () => {
    expect(isExpired("2027-01-07T12:00:00Z", now)).toBe(false);
    expect(isExpired("2026-12-30T12:00:00Z", now)).toBe(true);
  });
});
