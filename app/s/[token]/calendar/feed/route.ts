import { NextResponse, type NextRequest } from "next/server";
import { isIsoDay } from "@/lib/calendar/dates";
import { loadCalendarEvents } from "@/lib/calendar/queries";
import { coachCanEditPlan } from "@/lib/share/plan-edit";
import { resolveShare } from "@/lib/share/resolve";

/**
 * Calendar feed for a share link (same shape as /api/calendar). Nothing is draggable, except runs from
 * the plan when the link has the "can edit plan" right (the move is checked again on the server).
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/s/[token]/calendar/feed">) {
  const { token } = await params;
  const share = await resolveShare(token);
  if (!share) return NextResponse.json({ error: "not found" }, { status: 404 });
  const start = request.nextUrl.searchParams.get("start")?.slice(0, 10);
  const end = request.nextUrl.searchParams.get("end")?.slice(0, 10);
  if (!isIsoDay(start) || !isIsoDay(end) || end <= start) {
    return NextResponse.json({ error: "invalid range" }, { status: 400 });
  }
  try {
    const events = await loadCalendarEvents(share.supabase, start, end, { forCoach: true });
    return NextResponse.json(events.map((e) => ({
        ...e,
        editable: share.canEditPlan && e.extendedProps.kind === "plan" && coachCanEditPlan(e.extendedProps.plan),
      })), {
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch {
    return NextResponse.json({ error: "error" }, { status: 500 });
  }
}
