
import { NextResponse } from "next/server";
import { baseUrl } from "@/lib/http";
import { getStore } from "@/lib/store";
import { verifyToken } from "@/lib/tokens";
import { buildIcs, receiptCalendarEvent } from "@/lib/calendar";
import { REF_PATTERN } from "@/lib/validation";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
// GET /api/calendar/RL-XXXX?t=<manage token> -> .ics download (stable UID).
export async function GET(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  const { ref } = await ctx.params;
  const t = new URL(req.url).searchParams.get("t") || "";
  if (!REF_PATTERN.test(ref) || t.length < 20) return new NextResponse("not found", { status: 404 });
  let found; try { found = await getStore().getByRef(ref); } catch { return new NextResponse("setup required", { status: 503 }); }
  if (!found) return new NextResponse("not found", { status: 404 });
  const r = found.receipt;
  const ok = verifyToken(t, r.recipientTokenHash) || verifyToken(t, r.callerTokenHash);
  if (!ok) return new NextResponse("not found", { status: 404 });
  const ics = buildIcs(receiptCalendarEvent(r, `${baseUrl(req)}/r/${ref}?t=${t}`));
  return new NextResponse(ics, { headers: {
    "Content-Type": "text/calendar; charset=utf-8",
    "Content-Disposition": `attachment; filename="ringlater-${ref}.ics"`,
    "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
