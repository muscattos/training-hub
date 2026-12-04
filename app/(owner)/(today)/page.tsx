import { CoachComments } from "@/components/today/coach-comments";
import { RecentActivities } from "@/components/today/recent-activities";
import { MobilityWeekCard } from "@/components/today/mobility-week";
import { TodayPlanCard } from "@/components/today/plan-card";
import { ReadinessCard } from "@/components/checkin/readiness-card";
import { listActivities } from "@/lib/activities/queries";
import { addDays } from "@/lib/calendar/dates";
import { loadReadinessSnapshot } from "@/lib/checkin/queries";
import { recentCoachComments } from "@/lib/comments/queries";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";
import { loadMobilityWeek, loadPlansBetween } from "@/lib/today/queries";

/** "Dnes": the morning screen. Check-in, what to do today, news from the coach, last recordings. */
export default async function TodayPage() {
  const supabase = await createClient();
  const today = pragueToday();
  const tomorrow = addDays(today, 1);
  const weekAgo = `${addDays(today, -7)}T00:00:00Z`;
  const [readiness, plans, comments, recent, mobility] = await Promise.all([
    loadReadinessSnapshot(supabase, today),
    loadPlansBetween(supabase, today, tomorrow, today),
    recentCoachComments(supabase, weekAgo),
    listActivities(supabase, 3),
    loadMobilityWeek(supabase, today),
  ]);
  const title = new Date(`${today}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dnes</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">{title}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <ReadinessCard snapshot={readiness} checkinHref="/checkin" />
        <TodayPlanCard today={plans.filter((p) => p.date === today)} tomorrow={plans.filter((p) => p.date === tomorrow)} />
        <MobilityWeekCard week={mobility} today={today} />
        <CoachComments comments={comments} />
        <RecentActivities activities={recent} />
      </div>
    </div>
  );
}
