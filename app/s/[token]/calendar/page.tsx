import { CoachCalendar } from "@/components/calendar/coach-calendar";
import { ReadonlyCalendar } from "@/components/calendar/readonly-calendar";
import { requireShare } from "@/lib/share/resolve";
import { dateParam } from "@/lib/calendar/date-param";
import { coachDeletePlan, coachImportPlan, coachMovePlan, coachSavePlan } from "./actions";

export default async function SharedCalendarPage({ params, searchParams }: PageProps<"/s/[token]/calendar">) {
  const { token } = await params;
  const { date } = await searchParams;
  const { base, canEditPlan } = await requireShare(token);
  const feedUrl = `${base}/calendar/feed`;
  const activityBase = `${base}/activity/`;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Kalendář</h1>
      {canEditPlan ? (
        <CoachCalendar
          feedUrl={feedUrl}
          activityBase={activityBase}
          initialDate={dateParam(date)}
          actions={{
            save: coachSavePlan.bind(null, token),
            remove: coachDeletePlan.bind(null, token),
            move: coachMovePlan.bind(null, token),
            importPlan: coachImportPlan.bind(null, token),
          }}
        />
      ) : (
        <ReadonlyCalendar feedUrl={feedUrl} activityBase={activityBase} initialDate={dateParam(date)} />
      )}
    </div>
  );
}
