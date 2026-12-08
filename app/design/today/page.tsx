import type { Metadata } from "next";
import { ActivityList } from "@/components/activity/activity-list";
import { ReadinessCard } from "@/components/checkin/readiness-card";
import { BottomNav } from "@/components/layout/main-nav";
import { CoachComments } from "@/components/today/coach-comments";
import { MobilityWeekCard } from "@/components/today/mobility-week";
import { TodayPlanCard } from "@/components/today/plan-card";
import { WeekCard } from "@/components/today/week-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays } from "@/lib/calendar/dates";
import { SAMPLE_ACTIVITIES, SAMPLE_COMMENTS, SAMPLE_PLANS, SAMPLE_TODAY, sampleMobility, sampleReadiness, sampleWeek } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Dnes", robots: { index: false, follow: false } };

/** The "Dnes" screen built from production components with synthetic data; framed at phone width on /design. */
export default function DesignTodaySample() {
  const tomorrow = addDays(SAMPLE_TODAY, 1);
  const title = new Date(`${SAMPLE_TODAY}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-24 sm:pb-10">
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold">Dnes</h1>
          <p className="text-muted-foreground text-sm first-letter:uppercase">{title} · ukázková data</p>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <ReadinessCard snapshot={sampleReadiness()} checkinHref="/design/today" />
          <TodayPlanCard today={SAMPLE_PLANS.filter((p) => p.date === SAMPLE_TODAY)} tomorrow={SAMPLE_PLANS.filter((p) => p.date === tomorrow)} />
          <WeekCard week={sampleWeek()} today={SAMPLE_TODAY} />
          <MobilityWeekCard week={sampleMobility()} today={SAMPLE_TODAY} />
          <CoachComments comments={SAMPLE_COMMENTS} />
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Poslední tréninky</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityList activities={SAMPLE_ACTIVITIES} hrefBase="/design/today#" />
            </CardContent>
          </Card>
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
