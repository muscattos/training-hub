import { ReadonlyCalendar } from "@/components/calendar/readonly-calendar";
import { requireShare } from "@/lib/share/resolve";
import { dateParam } from "@/lib/calendar/date-param";

export default async function SharedCalendarPage({ params, searchParams }: PageProps<"/s/[token]/calendar">) {
  const { token } = await params;
  const { date } = await searchParams;
  const { base } = await requireShare(token);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Kalendář</h1>
      <ReadonlyCalendar feedUrl={`${base}/calendar/feed`} activityBase={`${base}/activity/`} initialDate={dateParam(date)} />
    </div>
  );
}
