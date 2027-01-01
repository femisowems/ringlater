// Domain types shared by the store, transitions, API routes and UI.
// Dates cross the API as ISO strings; the store keeps them as ISO strings too
// (Prisma converts to/from DateTime at its boundary).

export type ReceiptKind = "scheduled" | "call-now";
export type ReceiptStatus = "scheduled" | "confirmed" | "rescheduled" | "cancelled";
export type Actor = "recipient" | "caller";
export type TimelineActor = Actor | "system";
export type ActionKind = "confirm" | "reschedule" | "cancel" | "edit";

export interface ReceiptRecord {
  id: string;
  ref: string; // RL-XXXX, human reference from the extension
  kind: ReceiptKind;
  status: ReceiptStatus;
  callerName: string | null;
  callerMobile: string | null; // callback number
  recipientNumber: string;
  recipientLabel: string | null;
  scheduledFor: string; // ISO
  reason: string | null;
  detail: string | null;
  host: string | null; // website the number was tapped on, if known
  cancelReason: string | null;
  // SHA-256 hex hashes only — raw tokens are returned once at creation and
  // never stored, logged, or included in any later response.
  recipientTokenHash: string;
  callerTokenHash: string;
  expiresAt: string; // ISO
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface TimelineEvent {
  id: string;
  receiptRef: string;
  actor: TimelineActor;
  action: string; // created | confirm | reschedule | cancel | edit
  note: string;
  createdAt: string; // ISO
}

/** Receipt as exposed over the API: everything except the token hashes. */
export type PublicReceipt = Omit<ReceiptRecord, "recipientTokenHash" | "callerTokenHash">;

export function toPublicReceipt(r: ReceiptRecord): PublicReceipt {
  const { recipientTokenHash: _r, callerTokenHash: _c, ...rest } = r;
  return rest;
}

export class DomainError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
