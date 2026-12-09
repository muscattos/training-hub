import { NextResponse, type NextRequest } from "next/server";
import { isIsoDay } from "@/lib/calendar/dates";
import { loadCalendarEvents } from "@/lib/calendar/queries";
import { createClient } from "@/lib/supabase/server";

/** Calendar feed for FullCalendar: GET /api/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD (end exclusive). */
export async function GET(request: NextRequest) {
  const start = request.nextUrl.searchParams.get("start")?.slice(0, 10);
  const end = request.nextUrl.searchParams.get("end")?.slice(0, 10);
  if (!isIsoDay(start) || !isIsoDay(end) || end <= start) {
    return NextResponse.json({ error: "invalid range" }, { status: 400 });
  }
  const supabase = await createClient();
  try {
    return NextResponse.json(await loadCalendarEvents(supabase, start, end));
  } catch (e) {
    console.error("calendar feed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Kalendář se nepodařilo načíst." }, { status: 500 });
  }
}
