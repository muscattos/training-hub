import { ReadonlyCalendar } from "@/components/calendar/readonly-calendar";
import { requireShare } from "@/lib/share/resolve";

export default async function SharedCalendarPage({ params }: PageProps<"/s/[token]/calendar">) {
  const { token } = await params;
  const { base } = await requireShare(token);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Kalendář</h1>
      <ReadonlyCalendar feedUrl={`${base}/calendar/feed`} activityBase={`${base}/activity/`} />
    </div>
  );
}
