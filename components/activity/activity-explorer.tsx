"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { StreamCharts } from "@/components/charts/stream-charts";
import { TrackMap, type TrackPoint } from "@/components/map/track-map";
import { useExplorer } from "@/components/activity/explorer-context";
import type { ChartSeries } from "@/lib/activities/chart-series";
import { indexRange, selectionStats, type SelectionStreams } from "@/lib/activities/selection";
import { formatSpeedKmh } from "@/lib/activities/display";
import { formatDistance, formatDuration, formatPace } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Map + charts sharing one hover position and one selected stretch; series can be switched on and off. */
export function ActivityExplorer({
  series,
  track,
  zoneBounds,
  streams,
  pace,
}: {
  series: ChartSeries[];
  track: TrackPoint[];
  zoneBounds: number[] | null;
  streams: SelectionStreams;
  pace: boolean;
}) {
  const { t, range, setRange, hoverIdx, setHoverIdx, cursor, showCursorAt } = useExplorer();
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const visible = series.filter((s) => !hidden.has(s.key));
  const rangeIdx = useMemo(() => (range ? indexRange(t, range[0], range[1]) : null), [range, t]);
  const stats = useMemo(() => (range ? selectionStats(streams, range[0], range[1]) : null), [range, streams]);

  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(key)) next.delete(key);
      else if (series.length - next.size > 1) next.add(key); // keep at least one chart
      return next;
    });

  const pick = (idx: number) => {
    // a click outside the zoomed stretch shows the whole activity again
    if (range && (t[idx] < range[0] || t[idx] > range[1])) setRange(null);
    setHoverIdx(idx);
    showCursorAt(idx);
  };

  return (
    <div className="flex flex-col gap-4">
      {track.length > 1 && (
        <TrackMap points={track} hoverIdx={hoverIdx} zoneBounds={zoneBounds} rangeIdx={rangeIdx} onPick={pick} />
      )}

      {stats && range && (
        <div className="border-primary/40 bg-primary/5 animate-in fade-in slide-in-from-top-1 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border p-3 text-sm">
          <div className="text-primary text-xs font-semibold tracking-wide uppercase">Vybraný úsek</div>
          <Stat label="Čas" value={formatDuration(stats.durationS)} />
          {stats.distanceM != null && <Stat label="Vzdálenost" value={formatDistance(stats.distanceM)} />}
          {stats.avgSpeed != null && stats.avgSpeed > 0 && (
            <Stat label={pace ? "Ø tempo" : "Ø rychlost"} value={pace ? formatPace(stats.avgSpeed) : formatSpeedKmh(stats.avgSpeed)} />
          )}
          {stats.avgHr != null && <Stat label="Ø / max TF" value={`${Math.round(stats.avgHr)} / ${stats.maxHr} bpm`} />}
          {stats.avgCad != null && <Stat label="Ø kadence" value={`${Math.round(stats.avgCad)}`} />}
          {stats.ascentM != null && stats.ascentM >= 1 && <Stat label="Stoupání" value={`${Math.round(stats.ascentM)} m`} />}
          <button
            type="button"
            onClick={() => setRange(null)}
            className="text-muted-foreground hover:text-foreground ml-auto flex items-center gap-1 text-xs transition-colors"
          >
            <X className="size-3.5" /> Zrušit výběr
          </button>
        </div>
      )}

      {series.length > 0 && (
        <>
          {series.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {series.map((s) => {
                const on = !hidden.has(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => toggle(s.key)}
                    aria-pressed={on}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                      on ? "bg-secondary text-foreground" : "text-muted-foreground opacity-60 hover:opacity-100",
                    )}
                  >
                    <span className="size-2 rounded-full" style={{ background: on ? s.color : "transparent", border: `1.5px solid ${s.color}` }} />
                    {s.label}
                  </button>
                );
              })}
            </div>
          )}
          <StreamCharts t={t} series={visible} range={range} cursor={cursor} onHover={setHoverIdx} onRange={setRange} zoneBounds={zoneBounds} />
          <p className="text-muted-foreground text-xs">
            Tažením v grafu vybereš úsek (ukáže se na mapě i s průměry), dvojklikem vrátíš celý trénink. Pod každým grafem můžeš
            zadat pásmo (dvě hodnoty, u tepu i zóny): ukáže se jako zelený pruh, odchylky červeně a kolik času bylo mimo.
          </p>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground text-[11px]">{label}</div>
      <div className="font-semibold tabular-nums">{value}</div>
    </div>
  );
}
