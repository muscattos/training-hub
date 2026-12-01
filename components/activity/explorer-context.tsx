"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/** A selected stretch of the activity in seconds since start; null = whole activity. */
export type TimeRange = [number, number] | null;

type ExplorerState = {
  /** Full time axis of the (downsampled) streams. */
  t: number[];
  range: TimeRange;
  setRange: (r: TimeRange) => void;
  hoverIdx: number | null;
  setHoverIdx: (i: number | null) => void;
  /** A request to put the chart cursor on this stream index (map click). `n` makes repeats distinct. */
  cursor: { idx: number; n: number } | null;
  showCursorAt: (idx: number) => void;
};

const Ctx = createContext<ExplorerState | null>(null);

/** Shared state for map, charts, selection summary and lap table on the activity detail. */
export function ExplorerProvider({ t, children }: { t: number[]; children: ReactNode }) {
  const [range, setRangeState] = useState<TimeRange>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [cursor, setCursor] = useState<{ idx: number; n: number } | null>(null);

  const setRange = useCallback(
    (r: TimeRange) => {
      const first = t[0] ?? 0;
      const last = t[t.length - 1] ?? 0;
      // a range covering everything is "no selection"
      const next: TimeRange = !r || (r[0] <= first + 0.5 && r[1] >= last - 0.5) ? null : r;
      setRangeState((prev) =>
        prev === next || (prev && next && Math.abs(prev[0] - next[0]) < 0.5 && Math.abs(prev[1] - next[1]) < 0.5) ? prev : next,
      );
    },
    [t],
  );
  const showCursorAt = useCallback((idx: number) => setCursor((c) => ({ idx, n: (c?.n ?? 0) + 1 })), []);

  const value = useMemo(
    () => ({ t, range, setRange, hoverIdx, setHoverIdx, cursor, showCursorAt }),
    [t, range, setRange, hoverIdx, cursor, showCursorAt],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useExplorer(): ExplorerState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useExplorer must be used inside <ExplorerProvider>");
  return v;
}

/** Same as useExplorer, but null outside a provider (e.g. an activity without streams). */
export function useOptionalExplorer(): ExplorerState | null {
  return useContext(Ctx);
}
