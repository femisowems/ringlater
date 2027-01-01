import { resolveToken } from "@/lib/auth";
import { errorResponse, json, preflight, rateLimit } from "@/lib/http";
import { getStore } from "@/lib/store";
import { applyAction } from "@/lib/transitions";
import { DomainError, toPublicReceipt } from "@/lib/types";
import { actionSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/receipts/[ref]/actions { t, action, scheduledFor?, reason?,
 * detail?, callerMobile? } — confirm / reschedule / cancel / edit.
 * Returns the updated receipt, timeline, and a notificationPreview: the SMS
 * copy the other side would receive (with "<their link>" placeholder — the
 * other side's token is never exposed to the actor).
 */
export async function POST(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  try {
    if (!rateLimit(req, "action", 120, 10 * 60 * 1000)) {
      throw new DomainError(429, "rate_limited", "Too many requests. Try again later.");
    }
    const { ref } = await ctx.params;
    const body = await req.json().catch(() => null);
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        req,
        {
          error: "invalid",
          message: "Invalid action.",
          issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
        400,
      );
    }

    // allowExpired: applyAction turns expiry into a 409 for mutations, while
    // an invalid token still 404s before any state is revealed.
    const { receipt, actor } = await resolveToken(ref, parsed.data.t, { allowExpired: true });
    const result = applyAction(receipt, actor, parsed.data, new Date());
    await getStore().update(result.receipt, result.event);

    const after = await getStore().getByRef(ref);
    return json(req, {
      receipt: toPublicReceipt(result.receipt),
      actor,
      timeline: after?.timeline ?? [],
      notificationPreview: result.notificationPreview,
    });
  } catch (e) {
    return errorResponse(req, e);
  }
}
