import { describe, expect, it } from "vitest";
import { actionSchema, createReceiptSchema, validateScheduledFor } from "@/lib/validation";

const valid = {
  ref: "RL-7K2Q",
  kind: "scheduled",
  callerName: "Alex",
  callerMobile: "(437) 555-0100",
  recipientNumber: "+1 403 555 0148",
  scheduledFor: "2027-01-02T15:00:00.000Z",
  reason: "Existing job",
  detail: "Testing 123",
};

describe("createReceiptSchema", () => {
  it("accepts a well-formed receipt and trims empties away", () => {
    const parsed = createReceiptSchema.parse({ ...valid, host: "  " });
    expect(parsed.ref).toBe("RL-7K2Q");
    expect(parsed.host).toBeUndefined();
  });
  it("rejects bad refs, kinds, numbers and dates", () => {
    expect(createReceiptSchema.safeParse({ ...valid, ref: "XX-1" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, ref: "RL-7K2" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, kind: "later" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, recipientNumber: "call me" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, recipientNumber: "123" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, scheduledFor: "tomorrow" }).success).toBe(false);
    expect(createReceiptSchema.safeParse({ ...valid, detail: "x".repeat(501) }).success).toBe(false);
  });
});

describe("validateScheduledFor", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  it("rejects >2y future and >1d past on create", () => {
    expect(validateScheduledFor(new Date("2029-06-01T00:00:00Z"), now)).toMatch(/2 years/);
    expect(validateScheduledFor(new Date("2026-12-20T00:00:00Z"), now)).toMatch(/past/);
    expect(validateScheduledFor(new Date("2027-01-02T00:00:00Z"), now)).toBeNull();
  });
  it("requireFuture rejects past times for reschedule", () => {
    expect(
      validateScheduledFor(new Date("2026-12-31T11:00:00Z"), now, { requireFuture: true }),
    ).toMatch(/future/);
  });
});

describe("actionSchema", () => {
  it("requires a token and a known action", () => {
    expect(actionSchema.safeParse({ action: "confirm" }).success).toBe(false);
    expect(actionSchema.safeParse({ t: "x".repeat(43), action: "poke" }).success).toBe(false);
    expect(actionSchema.safeParse({ t: "x".repeat(43), action: "confirm" }).success).toBe(true);
  });
});
