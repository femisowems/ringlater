
import { baseUrl, errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { createReceiptFromBody } from "@/lib/create-receipt";
import { DomainError } from "@/lib/types";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function OPTIONS(req: Request) { return preflight(req); }
export async function POST(req: Request) {
  try {
    if (!rateLimit(req, "create", 30, 10 * 60 * 1000))
      throw new DomainError(429, "rate_limited", "Too many receipts created. Try again later.");
    const { receipt, manageUrl, callerManageUrl, devStore } =
      await createReceiptFromBody(await req.json().catch(() => null), baseUrl(req));
    return json(req, { ref: receipt.ref, status: receipt.status, manageUrl, callerManageUrl,
      expiresAt: receipt.expiresAt,
      ...(devStore ? { devStore: "in-memory dev store (no DATABASE_URL) — data is not persisted" } : {}) }, 201);
  } catch (e) { return errorResponse(req, e); }
}
