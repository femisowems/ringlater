"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Actor, PublicReceipt, TimelineEvent } from "@/lib/types";

interface ReceiptPayload {
  receipt: PublicReceipt;
  actor: Actor;
  timeline: TimelineEvent[];
  notificationPreview?: string;
}

type LoadState =
  | { phase: "loading" }
  | { phase: "invalid" }
  | { phase: "expired" }
  | { phase: "setup" }
  | { phase: "ready"; data: ReceiptPayload };

const STATUS_LABEL: Record<PublicReceipt["status"], string> = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled — please confirm",
  cancelled: "Cancelled",
};

function fmtWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
function fmtTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
function telHref(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

/** Live clock so the 15/30/60 tiles always show the real resulting time. */
function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function ReceiptClient({ refCode, token }: { refCode: string; token: string }) {
  const [state, setState] = useState<LoadState>({ phase: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cancelStep, setCancelStep] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [bookValue, setBookValue] = useState("");
  const [editDetail, setEditDetail] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const bookInput = useRef<HTMLInputElement>(null);
  const now = useNow();

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(refCode)}?t=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (res.status === 404) return setState({ phase: "invalid" });
      if (res.status === 410) return setState({ phase: "expired" });
      if (res.status === 503) return setState({ phase: "setup" });
      if (!res.ok) throw new Error("load failed");
      const data = (await res.json()) as ReceiptPayload;
      setState({ phase: "ready", data });
      setEditDetail(data.receipt.detail ?? "");
      setEditMobile(data.receipt.callerMobile ?? "");
    } catch {
      setState({ phase: "invalid" });
    }
  }, [refCode, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(refCode)}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ t: token, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as ReceiptPayload & { message?: string };
      if (!res.ok) {
        setError(data.message ?? "That did not work. Please try again.");
        if (res.status === 409) void load(); // state moved under us; refresh
        return;
      }
      setState({ phase: "ready", data });
      setPreview(data.notificationPreview ?? null);
      setCancelStep(false);
      setEditDetail(data.receipt.detail ?? "");
      setEditMobile(data.receipt.callerMobile ?? "");
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const shell = (children: React.ReactNode) => (
    <main className="wrap">
      <div className="brand">
        <div className="mark" aria-hidden="true">◷</div>
        <div>
          <b>RingLater</b>
          <span>Receipt {refCode}</span>
        </div>
      </div>
      {children}
      <p className="footer">
        This private link expires 7 days after the scheduled time.
        <br />
        RingLater by StarterDev
      </p>
    </main>
  );

  if (state.phase === "loading") {
    return shell(
      <section className="card" aria-live="polite">
        <p className="muted">Loading your receipt…</p>
      </section>,
    );
  }
  if (state.phase === "invalid") {
    return shell(
      <section className="card">
        <h1>This link is not valid</h1>
        <p className="muted small">
          The manage link may have been copied incompletely. Ask the other side
          to send the full link again.
        </p>
      </section>,
    );
  }
  if (state.phase === "expired") {
    return shell(
      <section className="card">
        <h1>This link has expired</h1>
        <p className="muted small">
          Manage links stop working 7 days after the scheduled time. Ask the
          other side to schedule a fresh call.
        </p>
      </section>,
    );
  }
  if (state.phase === "setup") {
    return shell(
      <section className="card">
        <h1>RingLater is not set up yet</h1>
        <p className="muted small">
          The receipt service has no database configured, so receipts cannot be
          shown. Please try again later.
        </p>
      </section>,
    );
  }

  const { receipt, actor, timeline } = state.data;
  const cancelled = receipt.status === "cancelled";
  const canConfirm = receipt.status === "scheduled" || receipt.status === "rescheduled";
  const otherName =
    actor === "recipient"
      ? (receipt.callerName ?? "the caller")
      : (receipt.recipientLabel ?? receipt.recipientNumber);
  const callTarget =
    actor === "caller" ? receipt.recipientNumber : receipt.callerMobile;

  return shell(
    <>
      <section className="card">
        <span className={`pill ${receipt.status}`}>{STATUS_LABEL[receipt.status]}</span>
        <p className="when">{fmtWhen(receipt.scheduledFor)}</p>
        <p className="muted small" style={{ marginTop: 0 }}>
          {actor === "recipient"
            ? `${receipt.callerName ?? "Someone"} would like to call you then.`
            : `Your call with ${otherName}.`}{" "}
          Times shown in your timezone.
        </p>
        <dl style={{ margin: 0 }}>
          <div className="kv">
            <dt>{actor === "recipient" ? "Caller" : "Calling"}</dt>
            <dd>{actor === "recipient" ? (receipt.callerName ?? "—") : (receipt.recipientLabel ?? receipt.recipientNumber)}</dd>
          </div>
          {receipt.callerMobile && (
            <div className="kv">
              <dt>Callback</dt>
              <dd>{receipt.callerMobile}</dd>
            </div>
          )}
          {actor === "caller" && (
            <div className="kv">
              <dt>Number</dt>
              <dd>{receipt.recipientNumber}</dd>
            </div>
          )}
          {receipt.reason && (
            <div className="kv">
              <dt>Reason</dt>
              <dd>{receipt.reason}</dd>
            </div>
          )}
          {receipt.detail && (
            <div className="kv">
              <dt>Detail</dt>
              <dd>{receipt.detail}</dd>
            </div>
          )}
          {receipt.host && (
            <div className="kv">
              <dt>From</dt>
              <dd>{receipt.host}</dd>
            </div>
          )}
          {cancelled && receipt.cancelReason && (
            <div className="kv">
              <dt>Cancel reason</dt>
              <dd>{receipt.cancelReason}</dd>
            </div>
          )}
          <div className="kv">
            <dt>Reference</dt>
            <dd>{receipt.ref}</dd>
          </div>
        </dl>

        {error && (
          <div className="notice error" role="alert">{error}</div>
        )}
        {preview && (
          <div className="preview" style={{ marginTop: 12 }} aria-live="polite">
            <b>Note for the other side</b>
            {preview}
            <div className="stack">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(preview);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                {copied ? "Copied ✓" : "Copy note"}
              </button>
            </div>
          </div>
        )}

        {!cancelled && (
          <div className="stack">
            {canConfirm && (
              <button type="button" className="primary" disabled={busy} onClick={() => act({ action: "confirm" })}>
                Confirm this time
              </button>
            )}
            {callTarget && (
              <a className="btn" href={telHref(callTarget)}>
                Call now — {callTarget}
              </a>
            )}
          </div>
        )}
      </section>

      {!cancelled && (
        <section className="card">
          <h2>
            Reschedule · now <span className="clock">{fmtTime(now)}</span>
          </h2>
          <div className="tiles">
            {[15, 30, 60].map((mins) => {
              const at = new Date(now.getTime() + mins * 60_000);
              return (
                <button
                  key={mins}
                  type="button"
                  disabled={busy}
                  onClick={() => act({ action: "reschedule", scheduledFor: at.toISOString() })}
                >
                  <b>{mins === 60 ? "1 hour" : `${mins} min`}</b>
                  <span>{fmtTime(at)}</span>
                </button>
              );
            })}
          </div>

          <label htmlFor="book">Or book a day and time</label>
          <div className="row">
            <input
              id="book"
              ref={bookInput}
              type="datetime-local"
              value={bookValue}
              onChange={(e) => setBookValue(e.target.value)}
              onClick={(e) => {
                // Same class as extension v0.6.1: field click should open
                // the picker, not only highlight a segment.
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  e.currentTarget.focus();
                }
              }}
            />
            <button
              type="button"
              style={{ flex: "0 0 auto", width: "auto" }}
              aria-label="Open calendar picker"
              onClick={() => {
                const el = bookInput.current;
                if (!el) return;
                // showPicker gives the native calendar on supporting browsers.
                try {
                  if (typeof el.showPicker === "function") el.showPicker();
                  else el.focus();
                } catch {
                  el.focus();
                }
              }}
            >
              📅 Calendar
            </button>
          </div>
          <div className="stack">
            <button
              type="button"
              className="primary"
              disabled={busy || !bookValue}
              onClick={() =>
                act({ action: "reschedule", scheduledFor: new Date(bookValue).toISOString() })
              }
            >
              Book this time
            </button>
          </div>
        </section>
      )}

      {!cancelled && (
        <section className="card">
          <h2>Edit details</h2>
          <label htmlFor="detail">Detail</label>
          <textarea
            id="detail"
            value={editDetail}
            maxLength={500}
            onChange={(e) => setEditDetail(e.target.value)}
            placeholder="One line the other side should know"
          />
          {actor === "caller" ? (
            <>
              <label htmlFor="mobile">Callback number</label>
              <input
                id="mobile"
                type="tel"
                value={editMobile}
                onChange={(e) => setEditMobile(e.target.value)}
                placeholder="(437) 555-0100"
              />
            </>
          ) : (
            <p className="muted small">
              The callback number can only be changed by the caller.
            </p>
          )}
          <div className="stack">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                act({
                  action: "edit",
                  detail: editDetail,
                  ...(actor === "caller" && editMobile.trim()
                    ? { callerMobile: editMobile.trim() }
                    : {}),
                })
              }
            >
              Save changes
            </button>
          </div>
        </section>
      )}

      {!cancelled && (
        <section className="card">
          <h2>Cancel</h2>
          {!cancelStep ? (
            <button type="button" className="danger" disabled={busy} onClick={() => setCancelStep(true)}>
              Cancel this call
            </button>
          ) : (
            <>
              <p className="small" style={{ marginTop: 0 }}>
                Cancel the call {fmtWhen(receipt.scheduledFor)}? The other side
                will see it as cancelled.
              </p>
              <label htmlFor="cancel-reason">Reason (optional)</label>
              <input
                id="cancel-reason"
                value={cancelReason}
                maxLength={500}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Something came up"
              />
              <div className="stack">
                <button
                  type="button"
                  className="danger-solid"
                  disabled={busy}
                  onClick={() =>
                    act({
                      action: "cancel",
                      ...(cancelReason.trim() ? { reason: cancelReason.trim() } : {}),
                    })
                  }
                >
                  Yes, cancel it
                </button>
                <button type="button" disabled={busy} onClick={() => setCancelStep(false)}>
                  Keep the call
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <section className="card">
        <h2>Timeline</h2>
        <ol className="timeline">
          {timeline.map((event) => (
            <li key={event.id}>
              {event.note}
              <time dateTime={event.createdAt}>{fmtWhen(event.createdAt)}</time>
            </li>
          ))}
        </ol>
      </section>
    </>,
  );
}
