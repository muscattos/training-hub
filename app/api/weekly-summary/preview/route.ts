import { NextResponse, type NextRequest } from "next/server";
import { nameFromMetadata } from "@/lib/auth";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";
import { appUrlFromEnv, summaryWeek } from "@/lib/weekly/config";
import { renderWeeklyEmail } from "@/lib/weekly/email";
import { loadWeeklySummary } from "@/lib/weekly/queries";

/**
 * The weekly e-mail exactly as it will be sent, for the signed-in user's own data (RLS).
 * Profil → Týdenní souhrn opens it; `?week=YYYY-MM-DD` shows another week. Sends nothing.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const week = summaryWeek(request.nextUrl.searchParams.get("week"), pragueToday());
  const summary = await loadWeeklySummary(supabase, week);
  const { html } = renderWeeklyEmail(summary, {
    appUrl: appUrlFromEnv(request.nextUrl.origin),
    name: nameFromMetadata(data.claims.user_metadata),
  });
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
