"use client";

import { useEffect, useState } from "react";
import { nudgeRest } from "@/lib/programs/workout";
import { beep } from "./beep";

export type RestTimer = {
  /** Running rest, or null. */
  rest: { endAt: number; label: string; /** Full length (s), for the draining bar. */ total: number } | null;
  /** Seconds left. */
  left: number;
  start: (seconds: number, label: string) => void;
  /** Add or take seconds (±15 from the buttons). */
  nudge: (deltaS: number) => void;
  stop: () => void;
};

/** Rest countdown by wall-clock end time, so it is right even after the phone was locked. Beeps at the end. */
export function useRestTimer(): RestTimer {
  const [rest, setRest] = useState<RestTimer["rest"]>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= rest.endAt) {
        beep();
        setRest(null);
      }
    }, 250);
    return () => clearInterval(t);
  }, [rest]);

  const left = rest ? Math.max(0, (rest.endAt - now) / 1000) : 0;
  return {
    rest,
    left,
    start(seconds, label) {
      const startedAt = Date.now();
      setNow(startedAt);
      setRest({ endAt: startedAt + seconds * 1000, label, total: seconds });
    },
    nudge(deltaS) {
      if (!rest) return;
      const next = nudgeRest(left, deltaS);
      setRest({ ...rest, endAt: Date.now() + next * 1000, total: Math.max(rest.total, next) });
    },
    stop: () => setRest(null),
  };
}
