import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Manage-link tokens: 32 random bytes, base64url (43 chars). Unguessable;
 * only the SHA-256 hash is stored, so a database leak does not hand out
 * working manage links. The raw token exists only in the link itself.
 */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Timing-safe check of a presented token against a stored hash. */
export function verifyToken(token: string, storedHash: string): boolean {
  if (!token || !storedHash) return false;
  const presented = Buffer.from(hashToken(token), "utf8");
  const stored = Buffer.from(storedHash, "utf8");
  if (presented.length !== stored.length) return false;
  return timingSafeEqual(presented, stored);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Manage links live until 7 days after the scheduled time (call-now receipts:
 * 7 days after creation), so either side can still reschedule or cancel
 * shortly after the call was due. Rescheduling extends expiry the same way.
 */
export function computeExpiry(kind: "scheduled" | "call-now", scheduledFor: Date, now: Date): Date {
  const base = kind === "call-now" ? now : scheduledFor;
  return new Date(base.getTime() + 7 * DAY_MS);
}

export function isExpired(expiresAt: string, now: Date): boolean {
  return now.getTime() > new Date(expiresAt).getTime();
}
