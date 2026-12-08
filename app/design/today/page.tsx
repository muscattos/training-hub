import type { Metadata } from "next";
import { BottomNav } from "@/components/layout/main-nav";
import { PageHeader } from "@/components/layout/page-header";
import { TodayBriefing } from "@/components/today/briefing";
import { CoachComments } from "@/components/today/coach-comments";
import { RecentActivities } from "@/components/today/recent-activities";
import { WeekCard } from "@/components/today/week-card";
import { addDays } from "@/lib/calendar/dates";
import { SAMPLE_ACTIVITIES, SAMPLE_COMMENTS, SAMPLE_PLANS, SAMPLE_TODAY, sampleMobility, sampleReadiness, sampleWeek } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Dnes", robots: { index: false, follow: false } };

/** The "Dnes" screen built from production components with synthetic data; framed at phone width on /design. */
export default function DesignTodaySample() {
  const tomorrow = addDays(SAMPLE_TODAY, 1);
  const title = new Date(`${SAMPLE_TODAY}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pt-6 pb-24 sm:pb-10">
        <PageHeader title="Dnes" meta={`${title} · ukázková data`} />
        <TodayBriefing
          snapshot={sampleReadiness()}
          today={SAMPLE_PLANS.filter((p) => p.date === SAMPLE_TODAY)}
          tomorrow={SAMPLE_PLANS.filter((p) => p.date === tomorrow)}
          checkinHref="/design/today"
        />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10">
          <WeekCard week={sampleWeek()} today={SAMPLE_TODAY} mobility={sampleMobility()} />
          <CoachComments comments={SAMPLE_COMMENTS} />
        </div>
        <RecentActivities activities={SAMPLE_ACTIVITIES} />
      </main>
      <BottomNav />
    </div>
  );
}
