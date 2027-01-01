import { describe, expect, it } from "vitest";
import { applyAction } from "@/lib/transitions";
import { DomainError, type ReceiptRecord } from "@/lib/types";

const now = new Date("2026-12-31T12:00:00Z");

function receipt(overrides: Partial<ReceiptRecord> = {}): ReceiptRecord {
  return {
    id: "id-1",
    ref: "RL-7K2Q",
    kind: "scheduled",
    status: "scheduled",
    callerName: "Alex",
    callerMobile: "(437) 555-0100",
    recipientNumber: "(403) 555-0148",
    recipientLabel: "Sam",
    scheduledFor: "2027-01-02T15:00:00.000Z",
    reason: "Existing job",
    detail: "Testing 123",
    host: null,
    cancelReason: null,
    recipientTokenHash: "a".repeat(64),
    callerTokenHash: "b".repeat(64),
    expiresAt: "2027-01-09T15:00:00.000Z",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...overrides,
  };
}

const token = "t".repeat(43);

function expectDomainError(fn: () => unknown, status: number, code: string) {
  try {
    fn();
    throw new Error("expected throw");
  } catch (e) {
    expect(e).toBeInstanceOf(DomainError);
    expect((e as DomainError).status).toBe(status);
    expect((e as DomainError).code).toBe(code);
  }
}

describe("confirm", () => {
  it("confirms from scheduled and rescheduled, with preview + timeline", () => {
    const r = applyAction(receipt(), "recipient", { t: token, action: "confirm" }, now);
    expect(r.receipt.status).toBe("confirmed");
    expect(r.event).toMatchObject({ actor: "recipient", action: "confirm" });
    expect(r.notificationPreview).toContain("Sam confirmed");
    expect(r.notificationPreview).toContain("Manage: <their link>");
    expect(r.notificationPreview).toContain("(ref RL-7K2Q)");
    const r2 = applyAction(receipt({ status: "rescheduled" }), "caller", { t: token, action: "confirm" }, now);
    expect(r2.receipt.status).toBe("confirmed");
  });
  it("rejects confirming an already-confirmed call (409)", () => {
    expectDomainError(
      () => applyAction(receipt({ status: "confirmed" }), "recipient", { t: token, action: "confirm" }, now),
      409,
      "not_confirmable",
    );
  });
});

describe("reschedule", () => {
  it("moves the call, sets rescheduled, extends expiry, previews old/new", () => {
    const r = applyAction(
      receipt({ status: "confirmed" }),
      "recipient",
      { t: token, action: "reschedule", scheduledFor: "2027-01-20T15:00:00.000Z" },
      now,
    );
    expect(r.receipt.status).toBe("rescheduled");
    expect(r.receipt.scheduledFor).toBe("2027-01-20T15:00:00.000Z");
    expect(r.receipt.expiresAt).toBe("2027-01-27T15:00:00.000Z");
    expect(r.notificationPreview).toContain("instead of");
    // a rescheduled call can be confirmed again
    expect(applyAction(r.receipt, "caller", { t: token, action: "confirm" }, now).receipt.status).toBe("confirmed");
  });
  it("rejects missing, past, and >2y times", () => {
    expectDomainError(() => applyAction(receipt(), "caller", { t: token, action: "reschedule" }, now), 400, "missing_time");
    expectDomainError(
      () => applyAction(receipt(), "caller", { t: token, action: "reschedule", scheduledFor: "2026-12-31T11:00:00Z" }, now),
      400,
      "invalid_time",
    );
    expectDomainError(
      () => applyAction(receipt(), "caller", { t: token, action: "reschedule", scheduledFor: "2029-06-01T00:00:00Z" }, now),
      400,
      "invalid_time",
    );
  });
});

describe("cancel + immutability", () => {
  it("cancels with an optional reason", () => {
    const r = applyAction(receipt(), "recipient", { t: token, action: "cancel", reason: "Something came up" }, now);
    expect(r.receipt.status).toBe("cancelled");
    expect(r.receipt.cancelReason).toBe("Something came up");
    expect(r.notificationPreview).toContain("cancel our call");
  });
  it("cancelled receipts cannot mutate (409 for every action)", () => {
    const cancelled = receipt({ status: "cancelled" });
    for (const input of [
      { t: token, action: "confirm" as const },
      { t: token, action: "reschedule" as const, scheduledFor: "2027-01-03T15:00:00Z" },
      { t: token, action: "cancel" as const },
      { t: token, action: "edit" as const, detail: "x" },
    ]) {
      expectDomainError(() => applyAction(cancelled, "caller", input, now), 409, "cancelled");
    }
  });
  it("expired receipts cannot mutate (409)", () => {
    expectDomainError(
      () => applyAction(receipt({ expiresAt: "2026-12-30T00:00:00Z" }), "caller", { t: token, action: "confirm" }, now),
      409,
      "expired",
    );
  });
});

describe("edit permissions", () => {
  it("either actor may edit the detail", () => {
    expect(
      applyAction(receipt(), "recipient", { t: token, action: "edit", detail: "Gate code 1234" }, now).receipt.detail,
    ).toBe("Gate code 1234");
    expect(
      applyAction(receipt(), "caller", { t: token, action: "edit", detail: "" }, now).receipt.detail,
    ).toBeNull();
  });
  it("callback number is caller-only (403 for recipient)", () => {
    expectDomainError(
      () => applyAction(receipt(), "recipient", { t: token, action: "edit", callerMobile: "(437) 555-0199" }, now),
      403,
      "forbidden",
    );
    const r = applyAction(receipt(), "caller", { t: token, action: "edit", callerMobile: "(437) 555-0199" }, now);
    expect(r.receipt.callerMobile).toBe("(437) 555-0199");
    expect(r.notificationPreview).toContain("(437) 555-0199");
  });
  it("empty edit is rejected", () => {
    expectDomainError(() => applyAction(receipt(), "caller", { t: token, action: "edit" }, now), 400, "nothing_to_edit");
  });
});

describe("notification previews never leak tokens", () => {
  it("contains the placeholder, not any token-shaped secret", () => {
    const r = applyAction(receipt(), "caller", { t: token, action: "confirm" }, now);
    expect(r.notificationPreview).not.toContain(token);
    expect(r.notificationPreview).not.toContain("a".repeat(64));
    expect(r.notificationPreview).toContain("<their link>");
  });
});
