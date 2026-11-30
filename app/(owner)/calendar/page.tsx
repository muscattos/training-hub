import { TrainingCalendar } from "@/components/calendar/training-calendar";

export default function CalendarPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Kalendář</h1>
      <TrainingCalendar />
    </div>
  );
}
