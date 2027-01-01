
import { randomUUID } from "node:crypto";
import { getStore } from "./store";
import { computeExpiry, generateToken, hashToken } from "./tokens";
import { DomainError, type ReceiptRecord } from "./types";
import { createReceiptSchema, validateScheduledFor } from "./validation";
export async function createReceiptFromBody(body: unknown, base: string) {
  const parsed = createReceiptSchema.safeParse(body);
  if (!parsed.success) throw new DomainError(400, "invalid",
    "Invalid receipt: " + parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
  const input = parsed.data; const now = new Date();
  const scheduledFor = new Date(input.scheduledFor);
  const problem = validateScheduledFor(scheduledFor, now);
  if (problem) throw new DomainError(400, "invalid_time", problem);
  const recipientToken = generateToken(), callerToken = generateToken();
  const receipt: ReceiptRecord = {
    id: randomUUID(), ref: input.ref, kind: input.kind, status: "scheduled",
    callerName: input.callerName ?? null, callerMobile: input.callerMobile ?? null,
    recipientNumber: input.recipientNumber, recipientLabel: input.recipientLabel ?? null,
    scheduledFor: scheduledFor.toISOString(), reason: input.reason ?? null,
    detail: input.detail ?? null, host: input.host ?? null, cancelReason: null,
    recipientTokenHash: hashToken(recipientToken), callerTokenHash: hashToken(callerToken),
    expiresAt: computeExpiry(input.kind, scheduledFor, now).toISOString(),
    createdAt: now.toISOString(), updatedAt: now.toISOString(),
  };
  const store = getStore();
  await store.create(receipt, { receiptRef: receipt.ref, actor: "system", action: "created",
    note: input.kind === "call-now" ? "Call-now receipt created." : "Call scheduled; receipt created.",
    createdAt: now.toISOString() });
  return { receipt, manageUrl: `${base}/r/${receipt.ref}?t=${recipientToken}`,
    callerManageUrl: `${base}/r/${receipt.ref}?t=${callerToken}`, devStore: store.kind === "memory-dev" };
}
