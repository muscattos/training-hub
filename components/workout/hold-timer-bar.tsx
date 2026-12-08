"use client";

import { Hourglass, SkipForward, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/programs/workout";
import { stepLabel } from "@/lib/workout/hold";
import { cn } from "@/lib/utils";
import type { HoldTimer } from "./use-hold-timer";

/** Big countdown of a timed hold with the current side, readable from the floor. */
export function HoldTimerBar({ timer }: { timer: HoldTimer }) {
  const r = timer.run;
  if (!r) return null;
  const step = r.steps[r.index];
  const holds = r.steps.filter((s) => s.kind === "hold").length;
  const nth = r.steps.slice(0, r.index + 1).filter((s) => s.kind === "hold").length;
  return (
    <div
      className={cn(
        "fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl flex-col gap-2 rounded-lg border p-4 shadow-lg sm:bottom-4",
        step.kind === "switch" ? "bg-secondary" : "bg-popover",
      )}
      role="timer"
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <Hourglass className="text-muted-foreground size-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1 truncate text-sm font-medium">{r.label}</div>
        <Button variant="ghost" size="icon" aria-label="Zrušit výdrž" onClick={timer.stop}>
          <X />
        </Button>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="label-caps">
            {stepLabel(step)}
            {holds > 1 && step.kind === "hold" ? ` (${nth}/${holds})` : ""}
          </div>
          <div className="font-display num text-[3rem] leading-none font-semibold">{formatClock(timer.left)}</div>
        </div>
        <Button variant="outline" onClick={timer.next}>
          <SkipForward /> {r.index === r.steps.length - 1 ? "Hotovo" : "Další"}
        </Button>
      </div>
    </div>
  );
}
