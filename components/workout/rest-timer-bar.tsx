"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/programs/workout";
import type { RestTimer } from "./use-rest-timer";

/**
 * Floating rest countdown above the bottom bar: big tabular clock, a line that drains to zero,
 * ±15 s and skip. The drain is a scaleX transform, so it stays on the compositor.
 */
export function RestTimerBar({ timer }: { timer: RestTimer }) {
  if (!timer.rest) return null;
  const share = timer.rest.total > 0 ? Math.min(1, timer.left / timer.rest.total) : 0;
  const ending = timer.left <= 5;
  return (
    <div
      className="bg-popover fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl overflow-hidden rounded-lg border shadow-lg sm:bottom-4"
      role="timer"
      aria-label={`Pauza po: ${timer.rest.label}`}
    >
      <div className="flex items-center gap-2 p-3">
        <div className="min-w-0 flex-1">
          <div className="label-caps">Pauza</div>
          <div className={`font-display num text-[2rem] leading-none font-semibold ${ending ? "text-primary" : ""}`}>
            {formatClock(timer.left)}
          </div>
          <div className="text-muted-foreground mt-1 truncate text-xs">po: {timer.rest.label}</div>
        </div>
        <Button variant="outline" size="icon" aria-label="O 15 s méně" onClick={() => timer.nudge(-15)}>
          <Minus />
        </Button>
        <Button variant="outline" size="icon" aria-label="O 15 s více" onClick={() => timer.nudge(15)}>
          <Plus />
        </Button>
        <Button variant="ghost" size="sm" onClick={timer.stop}>
          Přeskočit
        </Button>
      </div>
      <div className="bg-border h-1" aria-hidden>
        <div
          className="bg-primary h-full origin-left transition-transform duration-300 ease-linear"
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}
