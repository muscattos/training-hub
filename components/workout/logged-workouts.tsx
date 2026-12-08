import { Dumbbell } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSets, type LoggedWorkout } from "@/lib/workout/logged";

const dayText = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });

/** "Odcvičeno": the sets actually logged (kg × reps) for a plan or a watch activity. */
export function LoggedWorkouts({ workouts, title = "Odcvičeno" }: { workouts: LoggedWorkout[]; title?: string }) {
  if (!workouts.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Dumbbell className="text-muted-foreground size-4" aria-hidden />
          {title}
        </CardTitle>
        <CardDescription>Série, které byly zapsané v režimu tréninku.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {workouts.map((w) => (
          <div key={w.id} className="flex flex-col gap-2">
            <p className="text-sm">
              <span className="font-medium">{w.title}</span>
              <span className="text-muted-foreground">
                {" "}
                · {dayText(w.date)}
                {w.tonnageKg > 0 && ` · objem ${Math.round(w.tonnageKg).toLocaleString("cs-CZ")} kg`}
                {!w.finished && " · nedokončeno"}
              </span>
            </p>
            <ul className="divide-y rounded-lg border text-sm">
              {w.lines.map((l, i) => (
                <li key={i} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <span className="font-medium break-words">{l.name}</span>
                  <span className="text-muted-foreground tabular-nums sm:text-right">{formatSets(l.sets)}</span>
                </li>
              ))}
            </ul>
            {w.note && <p className="text-muted-foreground text-sm whitespace-pre-line">„{w.note}“</p>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
