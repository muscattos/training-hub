"use client";

import { useEffect, useRef, useState } from "react";
import type { HoldStep } from "@/lib/workout/hold";
import { beep } from "./beep";

export type HoldTimer = {
  /** Running hold, or null. */
  run: { steps: HoldStep[]; index: number; endAt: number; label: string } | null;
  /** Seconds left in the current step. */
  left: number;
  start: (steps: HoldStep[], label: string, onDone: () => void) => void;
  /** Ends the current step now (skip a side or the switch). */
  next: () => void;
  stop: () => void;
};

/**
 * Countdown for timed holds, step by step (left → switch → right). Uses wall-clock end times like the rest
 * timer, so it stays right after the phone was locked. Beeps after every step and calls `onDone` at the end.
 */
export function useHoldTimer(): HoldTimer {
  const [run, setRun] = useState<HoldTimer["run"]>(null);
  const [now, setNow] = useState(() => Date.now());
  const onDone = useRef<() => void>(() => {});

  const advance = (r: NonNullable<HoldTimer["run"]>, at: number) => {
    beep();
    const index = r.index + 1;
    if (index >= r.steps.length) {
      setRun(null);
      onDone.current();
    } else setRun({ ...r, index, endAt: at + r.steps[index].seconds * 1000 });
  };

  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= run.endAt) advance(run, n);
    }, 250);
    return () => clearInterval(t);
  }, [run]);

  return {
    run,
    left: run ? Math.max(0, (run.endAt - now) / 1000) : 0,
    start(steps, label, done) {
      if (!steps.length) return;
      const n = Date.now();
      onDone.current = done;
      setNow(n);
      setRun({ steps, index: 0, endAt: n + steps[0].seconds * 1000, label });
    },
    next() {
      if (run) advance(run, Date.now());
    },
    stop: () => setRun(null),
  };
}
