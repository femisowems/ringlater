import type { ActionKind, Actor, ReceiptRecord } from "./types";

/**
 * Notification previews: the human SMS copy the *other* side would receive.
 * SMS sending itself is NOT implemented here — this is the hook point where a
 * provider (e.g. Twilio) would later be wired in; see README "SMS hook".
 *
 * The other side's own manage link is never embedded: the actor performing an
 * action must not learn the other side's token. Previews therefore carry the
 * literal placeholder "Manage: <their link>", which the eventual sender
 * replaces with that side's own link at send time.
 *
 * Voice rules from docs/SMS-TEMPLATES.md: plain ASCII, who first, ref last.
 */

export function fmtWhenUtc(iso: string): string {
  const d = new Date(iso);
  const s = d.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return `${s} UTC`;
}

function actorName(receipt: ReceiptRecord, actor: Actor): string {
  if (actor === "caller") return receipt.callerName ?? receipt.callerMobile ?? "Your caller";
  return receipt.recipientLabel ?? receipt.recipientNumber;
}

export function notificationPreview(
  receipt: ReceiptRecord,
  actor: Actor,
  action: ActionKind,
  opts: { oldScheduledFor?: string } = {},
): string {
  const who = actorName(receipt, actor);
  const when = fmtWhenUtc(receipt.scheduledFor);
  const re = receipt.reason ? ` Re: ${receipt.reason}.` : "";
  const tail = ` Manage: <their link> (ref ${receipt.ref}).`;

  switch (action) {
    case "confirm":
      return `Good news - ${who} confirmed your call ${when}.${re}${tail}`;
    case "reschedule": {
      const old = opts.oldScheduledFor ? ` instead of ${fmtWhenUtc(opts.oldScheduledFor)}` : "";
      return `Hi, it's ${who} - can we move our call to ${when}${old}?${re}${tail}`;
    }
    case "cancel": {
      const why = receipt.cancelReason ? ` ${receipt.cancelReason}.` : "";
      return `Hi, it's ${who} - I need to cancel our call ${when}. Sorry about that.${why}${tail}`;
    }
    case "edit": {
      const detail = receipt.detail ? ` Note: ${receipt.detail}.` : "";
      const callback =
        actor === "caller" && receipt.callerMobile
          ? ` Please use this number for our call: ${receipt.callerMobile}.`
          : "";
      return `Hi, it's ${who} - updated our call ${when}.${detail}${callback}${tail}`;
    }
  }
}
