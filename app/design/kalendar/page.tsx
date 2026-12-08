import type { Metadata } from "next";
import { ReadonlyCalendar } from "@/components/calendar/readonly-calendar";
import { SAMPLE_TODAY } from "@/lib/design/sample";

export const metadata: Metadata = { title: "Ukázka: Kalendář", robots: { index: false, follow: false } };

/** The coach's read-only calendar fed by synthetic events (app/design/kalendar/feed). */
export default function DesignCalendarSample() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-6 pb-10">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Kalendář</h1>
        <p className="text-muted-foreground text-sm">Ukázková data</p>
      </div>
      <ReadonlyCalendar feedUrl="/design/kalendar/feed" activityBase="/design/kalendar#" initialDate={SAMPLE_TODAY} />
    </main>
  );
}
