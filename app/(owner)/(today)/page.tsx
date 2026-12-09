import { PageHeader } from "@/components/layout/page-header";
import { TodayBriefing } from "@/components/today/briefing";
import { CoachComments } from "@/components/today/coach-comments";
import { RecentActivities } from "@/components/today/recent-activities";
import { WeekCard } from "@/components/today/week-card";
import { listActivities } from "@/lib/activities/queries";
import { addDays } from "@/lib/calendar/dates";
import { loadReadinessSnapshot } from "@/lib/checkin/queries";
import { recentCoachComments } from "@/lib/comments/queries";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";
import { mondayOf } from "@/lib/today/mobility";
import { loadActivitiesAround, loadMobilityWeek, loadPlansBetween } from "@/lib/today/queries";
import { buildTodayWeek } from "@/lib/today/week";
import { loadShifts } from "@/lib/work-calendar/db";
import { shiftsOn } from "@/lib/work-calendar/ics";

/** "Dnes": the morning briefing (readiness + today's task), then the week, the coach's notes, last recordings. */
export default async function TodayPage() {
  const supabase = await createClient();
  const today = pragueToday();
  const tomorrow = addDays(today, 1);
  const weekAgo = `${addDays(today, -7)}T00:00:00Z`;
  const monday = mondayOf(today);
  const sunday = addDays(monday, 6);
  // This week's plans; on Sunday also tomorrow (next Monday) for the peek.
  const planTo = tomorrow > sunday ? tomorrow : sunday;
  const [readiness, plans, weekActivities, comments, recent, mobility, work] = await Promise.all([
    loadReadinessSnapshot(supabase, today),
    loadPlansBetween(supabase, monday, planTo, today),
    loadActivitiesAround(supabase, monday, sunday),
    recentCoachComments(supabase, weekAgo),
    listActivities(supabase, 3),
    loadMobilityWeek(supabase, today),
    loadShifts(supabase, today, addDays(today, 2)),
  ]);
  const title = new Date(`${today}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Dnes" meta={title} />
      <TodayBriefing
        snapshot={readiness}
        today={plans.filter((p) => p.date === today)}
        tomorrow={plans.filter((p) => p.date === tomorrow)}
        checkinHref="/checkin"
        shiftsToday={shiftsOn(work.shifts, today)}
        shiftsTomorrow={shiftsOn(work.shifts, tomorrow).filter((s) => s.date === tomorrow)}
      />
      <div className={comments.length ? "grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10" : "grid"}>
        <WeekCard week={buildTodayWeek(today, plans, weekActivities)} today={today} mobility={mobility} />
        <CoachComments comments={comments} />
      </div>
      <RecentActivities activities={recent} />
    </div>
  );
}
