import { randomUUID } from "node:crypto";
import { baseUrl, errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { getStore } from "@/lib/store";
import { computeExpiry, generateToken, hashToken } from "@/lib/tokens";
import { DomainError, type ReceiptRecord } from "@/lib/types";
import { createReceiptSchema, validateScheduledFor } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/receipts — create a hosted receipt and its two manage links.
 * Called by the extension (chrome-extension:// origin) when a call is
 * scheduled or placed. Raw tokens are returned exactly once, here; only
 * their SHA-256 hashes are stored.
 */
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "create", 30, 10 * 60 * 1000)) {
      throw new DomainError(429, "rate_limited", "Too many receipts created. Try again later.");
    }

    const body = await req.json().catch(() => null);
    const parsed = createReceiptSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        req,
        {
          error: "invalid",
          message: "Invalid receipt.",
          issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        400,
      );
    }
    const input = parsed.data;
    const now = new Date();
    const scheduledFor = new Date(input.scheduledFor);
    const problem = validateScheduledFor(scheduledFor, now);
    if (problem) throw new DomainError(400, "invalid_time", problem);

    const recipientToken = generateToken();
    const callerToken = generateToken();
    const expiresAt = computeExpiry(input.kind, scheduledFor, now);

    const receipt: ReceiptRecord = {
      id: randomUUID(),
      ref: input.ref,
      kind: input.kind,
      status: "scheduled",
      callerName: input.callerName ?? null,
      callerMobile: input.callerMobile ?? null,
      recipientNumber: input.recipientNumber,
      recipientLabel: input.recipientLabel ?? null,
      scheduledFor: scheduledFor.toISOString(),
      reason: input.reason ?? null,
      detail: input.detail ?? null,
      host: input.host ?? null,
      cancelReason: null,
      recipientTokenHash: hashToken(recipientToken),
      callerTokenHash: hashToken(callerToken),
      expiresAt: expiresAt.toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const store = getStore(); // throws 503 setup-required in prod without DATABASE_URL
    await store.create(receipt, {
      receiptRef: receipt.ref,
      actor: "system",
      action: "created",
      note:
        input.kind === "call-now"
          ? "Call-now receipt created."
          : "Call scheduled; receipt created.",
      createdAt: now.toISOString(),
    });

    const base = baseUrl(req);
    return json(
      req,
      {
        ref: receipt.ref,
        status: receipt.status,
        // Recipient's link goes in the note for them; caller's link is their
        // own proof/manage page. Each side only ever sees its own token.
        manageUrl: `${base}/r/${receipt.ref}?t=${recipientToken}`,
        callerManageUrl: `${base}/r/${receipt.ref}?t=${callerToken}`,
        expiresAt: receipt.expiresAt,
        ...(store.kind === "memory-dev"
          ? { devStore: "in-memory dev store (no DATABASE_URL) — data is not persisted" }
          : {}),
      },
      201,
    );
  } catch (e) {
    return errorResponse(req, e);
  }
}
