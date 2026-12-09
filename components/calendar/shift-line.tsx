import { BriefcaseBusiness } from "lucide-react";
import { shiftTimeText, type Shift } from "@/lib/work-calendar/ics";
import { cn } from "@/lib/utils";

/** The work shift(s) of a day from the user's Google Calendar, as one quiet line of context. */
export function ShiftLine({ shifts, className }: { shifts: Shift[]; className?: string }) {
  if (!shifts.length) return null;
  return (
    <ul className={cn("text-muted-foreground flex flex-col gap-0.5 text-sm", className)} aria-label="Směna v práci">
      {shifts.map((s) => (
        <li key={s.id} className="flex min-w-0 items-center gap-1.5">
          <BriefcaseBusiness className="size-3.5 shrink-0" aria-hidden />
          <span className="num shrink-0">{shiftTimeText(s)}</span>
          <span className="truncate">· {s.title}</span>
        </li>
      ))}
    </ul>
  );
}

