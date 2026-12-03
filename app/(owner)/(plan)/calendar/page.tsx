import { TrainingCalendar } from "@/components/calendar/training-calendar";
import { dateParam } from "@/lib/calendar/date-param";

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const { date } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Kalendář</h1>
      <TrainingCalendar initialDate={dateParam(date)} />
    </div>
  );
}
