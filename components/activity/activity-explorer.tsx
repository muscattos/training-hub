"use client";

import { useState } from "react";
import { StreamCharts } from "@/components/charts/stream-charts";
import { TrackMap, type TrackPoint } from "@/components/map/track-map";
import type { ChartSeries } from "@/lib/activities/chart-series";

/** Map + charts sharing one hover position (chart cursor moves the marker on the map). */
export function ActivityExplorer({ t, series, track }: { t: number[]; series: ChartSeries[]; track: TrackPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {track.length > 1 && <TrackMap points={track} hoverIdx={hoverIdx} />}
      {series.length > 0 && (
        <>
          <StreamCharts t={t} series={series} onHover={setHoverIdx} />
          <p className="text-muted-foreground text-xs">Tažením myši v grafu přiblížíš úsek, dvojklikem vrátíš celý trénink.</p>
        </>
      )}
    </div>
  );
}
