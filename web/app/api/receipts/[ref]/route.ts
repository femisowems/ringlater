import { resolveToken } from "@/lib/auth";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { DomainError, toPublicReceipt } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/receipts/[ref]?t=token — receipt, actor role, and timeline. */
export async function GET(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  try {
    if (!rateLimit(req, "read", 240, 10 * 60 * 1000)) {
      throw new DomainError(429, "rate_limited", "Too many requests. Try again later.");
    }
    const { ref } = await ctx.params;
    const token = new URL(req.url).searchParams.get("t");
    const { receipt, timeline, actor } = await resolveToken(ref, token);
    return json(req, { receipt: toPublicReceipt(receipt), actor, timeline });
  } catch (e) {
    return errorResponse(req, e);
  }
}
