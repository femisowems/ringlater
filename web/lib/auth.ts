import { getStore } from "./store";
import { isExpired, verifyToken } from "./tokens";
import { DomainError, type Actor, type ReceiptRecord, type TimelineEvent } from "./types";

/**
 * Resolve a manage token to its receipt + actor role. Invalid token and
 * unknown ref are indistinguishable (404, no number leakage); a valid token
 * on an expired receipt gets 410 with no receipt data.
 */
export async function resolveToken(
  ref: string,
  token: string | null,
  opts: { allowExpired?: boolean } = {},
): Promise<{ receipt: ReceiptRecord; timeline: TimelineEvent[]; actor: Actor }> {
  if (!token) throw new DomainError(404, "not_found", "This link is not valid.");
  const found = await getStore().getByRef(ref);
  if (!found) throw new DomainError(404, "not_found", "This link is not valid.");

  const { receipt, timeline } = found;
  let actor: Actor | null = null;
  if (verifyToken(token, receipt.recipientTokenHash)) actor = "recipient";
  else if (verifyToken(token, receipt.callerTokenHash)) actor = "caller";
  if (!actor) throw new DomainError(404, "not_found", "This link is not valid.");

  if (!opts.allowExpired && isExpired(receipt.expiresAt, new Date())) {
    throw new DomainError(410, "expired", "This manage link has expired.");
  }
  return { receipt, timeline, actor };
}
