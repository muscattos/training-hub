import { History, TrendingUp } from "lucide-react";
import { lastTimeText, suggestLoad, type LastTime } from "@/lib/workout/progression";

/** "Minule (1. 12.): 3 × 8 @ 60 kg · zkus 62,5 kg" (double progression). Nothing when never done before. */
export function LastTimeHint({ last, targetReps }: { last: LastTime | undefined; targetReps: string }) {
  if (!last) return null;
  const suggestion = suggestLoad(targetReps, last);
  const day = new Date(`${last.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });
  return (
    <p className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
      <History className="size-3.5" /> Minule ({day}): {lastTimeText(last)}
      {suggestion?.up && (
        <span className="text-primary flex items-center gap-0.5 font-medium">
          <TrendingUp className="size-3.5" /> zkus {String(suggestion.load_kg).replace(".", ",")} kg
        </span>
      )}
    </p>
  );
}
