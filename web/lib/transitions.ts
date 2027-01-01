import { computeExpiry, isExpired } from "./tokens";
import { notificationPreview } from "./sms";
import { validateScheduledFor } from "./validation";
import {
  DomainError,
  type ActionKind,
  type Actor,
  type ReceiptRecord,
  type TimelineEvent,
} from "./types";
import type { ActionInput } from "./validation";

export interface TransitionResult {
  receipt: ReceiptRecord;
  event: Omit<TimelineEvent, "id">;
  notificationPreview: string;
}

function actorLabel(receipt: ReceiptRecord, actor: Actor): string {
  return actor === "caller"
    ? (receipt.callerName ?? "The caller")
    : (receipt.recipientLabel ?? "The recipient");
}

/**
 * Pure state transitions for receipt actions. Rules:
 * - cancelled or expired receipts cannot mutate (409);
 * - confirm only from scheduled/rescheduled;
 * - reschedule sets status rescheduled (needs a fresh confirm), validates the
 *   new time is future and < 2 years out, and extends link expiry;
 * - cancel from any live status, optional reason;
 * - edit: either actor may edit the detail (and reason); the callback number
 *   (callerMobile) is caller-only (403 for the recipient).
 */
export function applyAction(
  current: ReceiptRecord,
  actor: Actor,
  input: ActionInput,
  now: Date,
): TransitionResult {
  if (isExpired(current.expiresAt, now)) {
    throw new DomainError(409, "expired", "This manage link has expired.");
  }
  if (current.status === "cancelled") {
    throw new DomainError(409, "cancelled", "This call was cancelled and can no longer be changed.");
  }

  const receipt: ReceiptRecord = { ...current, updatedAt: now.toISOString() };
  const who = actorLabel(current, actor);
  let note: string;
  const oldScheduledFor = current.scheduledFor;

  switch (input.action) {
    case "confirm": {
      if (current.status !== "scheduled" && current.status !== "rescheduled") {
        throw new DomainError(409, "not_confirmable", "This call is already confirmed.");
      }
      receipt.status = "confirmed";
      note = `${who} confirmed the call.`;
      break;
    }
    case "reschedule": {
      if (!input.scheduledFor) {
        throw new DomainError(400, "missing_time", "Reschedule needs a new time (scheduledFor).");
      }
      const when = new Date(input.scheduledFor);
      const problem = validateScheduledFor(when, now, { requireFuture: true });
      if (problem) throw new DomainError(400, "invalid_time", problem);
      receipt.scheduledFor = when.toISOString();
      receipt.status = "rescheduled";
      const extended = computeExpiry(receipt.kind, when, now);
      if (extended.getTime() > new Date(receipt.expiresAt).getTime()) {
        receipt.expiresAt = extended.toISOString();
      }
      note = `${who} moved the call to a new time.`;
      break;
    }
    case "cancel": {
      receipt.status = "cancelled";
      receipt.cancelReason = input.reason ?? null;
      note = input.reason ? `${who} cancelled: ${input.reason}` : `${who} cancelled the call.`;
      break;
    }
    case "edit": {
      if (input.callerMobile !== undefined && actor !== "caller") {
        throw new DomainError(403, "forbidden", "Only the caller can change the callback number.");
      }
      if (input.detail === undefined && input.callerMobile === undefined && input.reason === undefined) {
        throw new DomainError(400, "nothing_to_edit", "Edit needs a detail, reason, or callback number.");
      }
      if (input.detail !== undefined) receipt.detail = input.detail ? input.detail : null;
      if (input.reason !== undefined) receipt.reason = input.reason;
      if (input.callerMobile !== undefined) receipt.callerMobile = input.callerMobile;
      note = `${who} updated the call details.`;
      break;
    }
  }

  return {
    receipt,
    event: {
      receiptRef: receipt.ref,
      actor,
      action: input.action as ActionKind,
      note,
      createdAt: now.toISOString(),
    },
    notificationPreview: notificationPreview(receipt, actor, input.action, { oldScheduledFor }),
  };
}
