import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { MobilityWeek } from "@/lib/today/mobility";

const DAY = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

/** Days with stretching this week against the program's target (5 days, R164). Hidden when nothing is planned or done. */
export function MobilityWeekCard({ week, today }: { week: MobilityWeek; today: string }) {
  if (!week.planned && !week.done) return null;
  const reached = week.done >= week.target;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Mobilita tento týden</CardTitle>
        <CardDescription>Program: statický strečink 5–10 min aspoň {week.target} dní v týdnu (R164)</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm">
          <span className={cn("text-2xl font-semibold tabular-nums", reached && "text-emerald-600 dark:text-emerald-400")}>
            {week.done} / {week.target}
          </span>{" "}
          <span className="text-muted-foreground">dní odcvičeno</span>
        </p>
        <ol className="grid grid-cols-7 gap-1.5" aria-label="Dny v týdnu">
          {week.days.map((d, i) => (
            <li key={d.date} className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  "size-7 rounded-full border-2",
                  d.done ? "bg-primary border-primary" : d.planned ? "border-primary/50" : "border-border",
                  d.date === today && "ring-ring ring-2 ring-offset-2 ring-offset-background",
                )}
                title={d.done ? "odcvičeno" : d.planned ? "naplánováno" : "nic"}
              />
              <span className={cn("text-xs", d.date === today ? "font-semibold" : "text-muted-foreground")}>{DAY[i]}</span>
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground text-xs">Plný kruh = odcvičeno, obrys = naplánováno. Počítá se mikroblok i hlavní mobilní jednotka.</p>
      </CardContent>
    </Card>
  );
}
