"use client";

import { Minus, Plus, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/programs/workout";
import type { RestTimer } from "./use-rest-timer";

/** Floating rest countdown above the bottom bar, with ±15 s and skip. */
export function RestTimerBar({ timer }: { timer: RestTimer }) {
  if (!timer.rest) return null;
  return (
    <div
      className="bg-card fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center gap-2 rounded-lg border p-3 shadow-lg sm:bottom-4"
      role="timer"
    >
      <Timer className="text-primary size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-2xl font-semibold tabular-nums">{formatClock(timer.left)}</div>
        <div className="text-muted-foreground truncate text-xs">Pauza po: {timer.rest.label}</div>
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
  );
}
