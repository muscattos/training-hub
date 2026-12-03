import { redirect } from "next/navigation";
import { pragueToday } from "@/lib/overview/queries";
import { loadSessionsBetween } from "@/lib/programs/session-db";
import { createClient } from "@/lib/supabase/server";

/** Shortcut to today's session: opens it directly when there is exactly one main (non-micro) session. */
export default async function TodayPage() {
  const supabase = await createClient();
  const today = pragueToday();
  const sessions = await loadSessionsBetween(supabase, today, today).catch(() => []);
  const main = sessions.filter((s) => s.kind !== "mobility-micro");
  const pick = main.length === 1 ? main[0] : sessions.length === 1 ? sessions[0] : null;
  if (pick) redirect(`/programs/${encodeURIComponent(pick.programId)}/session/${encodeURIComponent(pick.session_id)}`);
  redirect("/programs#dnes");
}
