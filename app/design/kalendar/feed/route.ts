import { NextResponse, type NextRequest } from "next/server";
import { isIsoDay } from "@/lib/calendar/dates";
import { sampleCalendarEvents } from "@/lib/design/sample";

/** Synthetic calendar feed for the /design specimen (same shape as /api/calendar). */
export function GET(request: NextRequest) {
  const start = request.nextUrl.searchParams.get("start")?.slice(0, 10);
  const end = request.nextUrl.searchParams.get("end")?.slice(0, 10);
  if (!isIsoDay(start) || !isIsoDay(end) || end <= start) return NextResponse.json({ error: "invalid range" }, { status: 400 });
  return NextResponse.json(sampleCalendarEvents(start, end));
}
