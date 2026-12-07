"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { ZONE_COLORS } from "@/components/activity/zone-bars";
import type { TimeRange } from "@/components/activity/explorer-context";
import type { ChartSeries } from "@/lib/activities/chart-series";
import { bandStats, formatBandValue, makeBand, parseBandValue, zoneBand, type Band } from "@/lib/analytics/band";
import { cn } from "@/lib/utils";

type Saved = { lo: string; hi: string; zones: [number, number] | null };
const EMPTY: Saved = { lo: "", hi: "", zones: null };
const storageKey = (key: string) => `th-band:${key}`;

const pct = (part: number, total: number) => `${Math.round((part / total) * 100)} %`;

/**
 * Two values per chart (e.g. heart rate 110–120) drawn as a band, with the share of time below,
 * inside and above it. Heart rate can also take whole zones (Z1–Z5). Kept in this browser per chart
 * type, so the same band follows from one activity to the next; nothing is written to the database,
 * which is why the coach can use it in the read-only view too.
 */
export function useBandControl(series: ChartSeries, t: number[], range: TimeRange, zoneBounds: number[] | null) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  // Read after hydration (the server has no localStorage).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(series.key));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
      if (raw) setSaved({ ...EMPTY, ...(JSON.parse(raw) as Partial<Saved>) });
    } catch {
      // storage blocked or garbage: start empty
    }
    setLoaded(true);
  }, [series.key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (!saved.lo && !saved.hi) localStorage.removeItem(storageKey(series.key));
      else localStorage.setItem(storageKey(series.key), JSON.stringify(saved));
    } catch {
      // not important enough to report
    }
  }, [saved, loaded, series.key]);

  const maxHr = useMemo(() => {
    let m: number | null = null;
    for (const v of series.values) if (v !== null && (m === null || v > m)) m = v;
    return m;
  }, [series.values]);

  const lo = parseBandValue(saved.lo, series.format);
  const hi = parseBandValue(saved.hi, series.format);
  // A stable object: the chart is rebuilt when the band changes, not on every hover.
  const band: Band | null = useMemo(() => makeBand(lo, hi), [lo, hi]);
  const stats = useMemo(() => (band ? bandStats(t, series.values, band, range?.[0], range?.[1]) : null), [t, series.values, band, range]);

  const pickZone = (z: number) => {
    if (!zoneBounds) return;
    const cur = saved.zones;
    let next: [number, number] | null;
    if (cur && cur[0] === z && cur[1] === z) next = null;
    else if (cur && (z < cur[0] || z > cur[1])) next = [Math.min(cur[0], z), Math.max(cur[1], z)];
    else next = [z, z];
    const b = next ? zoneBand(zoneBounds, next[0], next[1], maxHr) : null;
    setSaved(b ? { lo: formatBandValue(b.lo, "int"), hi: formatBandValue(b.hi, "int"), zones: next } : EMPTY);
  };

  const pace = series.format === "pace";
  const input = "h-8 w-16 rounded-md border bg-transparent px-1.5 text-center text-sm tabular-nums";
  const placeholder = pace ? "5:30" : series.key === "hr" ? "120" : "";
  const zoneCount = zoneBounds?.length ?? 0;

  const control = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Pásmo</span>
        <input
          className={input}
          inputMode={pace ? "text" : "decimal"}
          placeholder={placeholder}
          value={saved.lo}
          onChange={(e) => setSaved({ ...saved, lo: e.target.value, zones: null })}
          aria-label={`${series.label}: spodní hranice`}
        />
        <span className="text-muted-foreground">–</span>
        <input
          className={input}
          inputMode={pace ? "text" : "decimal"}
          placeholder={pace ? "6:00" : ""}
          value={saved.hi}
          onChange={(e) => setSaved({ ...saved, hi: e.target.value, zones: null })}
          aria-label={`${series.label}: horní hranice`}
        />
        <span className="text-muted-foreground">{series.unit}</span>
        {(saved.lo || saved.hi) && (
          <button type="button" onClick={() => setSaved(EMPTY)} className="text-muted-foreground hover:text-foreground p-1" aria-label="Zrušit pásmo">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      {zoneCount > 0 && (
        <div className="flex items-center gap-1" role="group" aria-label="Tepové zóny">
          {Array.from({ length: zoneCount }, (_, i) => i + 1).map((z) => {
            const on = !!saved.zones && z >= saved.zones[0] && z <= saved.zones[1];
            return (
              <button
                key={z}
                type="button"
                onClick={() => pickZone(z)}
                aria-pressed={on}
                className={cn(
                  "rounded-md border px-1.5 py-0.5 font-medium tabular-nums transition-colors",
                  on ? "text-white" : "text-muted-foreground hover:text-foreground",
                )}
                style={on ? { background: ZONE_COLORS[z], borderColor: ZONE_COLORS[z] } : { borderColor: `${ZONE_COLORS[z]}80` }}
              >
                Z{z}
              </button>
            );
          })}
        </div>
      )}
      {stats && stats.totalS > 0 && (
        <p className="tabular-nums">
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">v pásmu {pct(stats.inS, stats.totalS)}</span>
          <span className="text-muted-foreground">
            {" "}
            · {pace ? "rychleji" : "pod"} {pct(stats.belowS, stats.totalS)} · {pace ? "pomaleji" : "nad"} {pct(stats.aboveS, stats.totalS)}
            {range ? " (vybraný úsek)" : ""}
          </span>
        </p>
      )}
    </div>
  );

  return { band, control };
}
