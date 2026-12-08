import { CoachComments } from "@/components/today/coach-comments";
import { RecentActivities } from "@/components/today/recent-activities";
import { MobilityWeekCard } from "@/components/today/mobility-week";
import { TodayPlanCard } from "@/components/today/plan-card";
import { WeekCard } from "@/components/today/week-card";
import { ReadinessCard } from "@/components/checkin/readiness-card";
import { listActivities } from "@/lib/activities/queries";
import { addDays } from "@/lib/calendar/dates";
import { loadReadinessSnapshot } from "@/lib/checkin/queries";
import { recentCoachComments } from "@/lib/comments/queries";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";
import { mondayOf } from "@/lib/today/mobility";
import { loadActivitiesAround, loadMobilityWeek, loadPlansBetween } from "@/lib/today/queries";
import { buildTodayWeek } from "@/lib/today/week";

/** "Dnes": the morning screen. Check-in, what to do today, this week, news from the coach, last recordings. */
export default async function TodayPage() {
  const supabase = await createClient();
  const today = pragueToday();
  const tomorrow = addDays(today, 1);
  const weekAgo = `${addDays(today, -7)}T00:00:00Z`;
  const monday = mondayOf(today);
  const sunday = addDays(monday, 6);
  // This week's plans; on Sunday also tomorrow (next Monday) for the peek.
  const planTo = tomorrow > sunday ? tomorrow : sunday;
  const [readiness, plans, weekActivities, comments, recent, mobility] = await Promise.all([
    loadReadinessSnapshot(supabase, today),
    loadPlansBetween(supabase, monday, planTo, today),
    loadActivitiesAround(supabase, monday, sunday),
    recentCoachComments(supabase, weekAgo),
    listActivities(supabase, 3),
    loadMobilityWeek(supabase, today),
  ]);
  const title = new Date(`${today}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Dnes</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">{title}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <ReadinessCard snapshot={readiness} checkinHref="/checkin" />
        <TodayPlanCard today={plans.filter((p) => p.date === today)} tomorrow={plans.filter((p) => p.date === tomorrow)} />
        <WeekCard week={buildTodayWeek(today, plans, weekActivities)} today={today} />
        <MobilityWeekCard week={mobility} today={today} />
        <CoachComments comments={comments} />
        <RecentActivities activities={recent} />
      </div>
    </div>
  );
}
