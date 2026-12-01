"use client";

import { useEffect, useRef } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { useThemeVersion } from "@/lib/use-theme-version";
import type { ChartSeries } from "@/lib/activities/chart-series";
import type { TimeRange } from "@/components/activity/explorer-context";

const SYNC_KEY = "activity-streams";
const HEIGHT = 140;

export function formatClock(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function formatValue(v: number | null | undefined, format: ChartSeries["format"]): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  if (format === "pace") return formatClock(v);
  if (format === "dec1") return v.toLocaleString("cs-CZ", { maximumFractionDigits: 1 });
  return Math.round(v).toString();
}

type ChartProps = {
  t: number[];
  series: ChartSeries;
  range: TimeRange;
  cursor: { idx: number; n: number } | null;
  onHover: (idx: number | null) => void;
  onRange: (r: TimeRange) => void;
};

function Chart({ t, series, range, cursor, onHover, onRange }: ChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const plotRef = useRef<uPlot | null>(null);
  const theme = useThemeVersion();
  // latest props for uPlot hooks and for the first draw, without re-creating the chart
  const latest = useRef({ onHover, onRange, range });
  useEffect(() => {
    latest.current = { onHover, onRange, range };
  }, [onHover, onRange, range]);

  useEffect(() => {
    const container = el.current;
    if (!container) return;
    const css = getComputedStyle(container);
    const axisColor = css.getPropertyValue("color") || "#6b7280";
    const gridColor = "rgba(127,127,127,0.15)";
    // the initial draw reports the full range; ignore it so a remount does not clear the selection
    let ready = false;

    const opts: uPlot.Options = {
      width: container.clientWidth,
      height: HEIGHT,
      cursor: { sync: { key: SYNC_KEY }, drag: { x: true, y: false } },
      legend: { show: true },
      scales: {
        x: { time: false },
        y: {
          ...(series.invert ? { dir: -1 as const } : {}),
          ...(series.range ? { range: series.range } : {}),
        },
      },
      axes: [
        {
          stroke: axisColor,
          grid: { stroke: gridColor },
          ticks: { stroke: gridColor },
          incrs: [10, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600, 7200],
          values: (_u, splits) => splits.map(formatClock),
        },
        {
          stroke: axisColor,
          grid: { stroke: gridColor },
          ticks: { stroke: gridColor },
          size: 56,
          ...(series.format === "pace" ? { incrs: [5, 15, 30, 60, 120, 300, 600] } : {}),
          values: (_u, splits) => splits.map((v) => formatValue(v, series.format)),
        },
      ],
      series: [
        { label: "Čas", value: (_u, v) => (v === null ? "–" : formatClock(v)) },
        {
          label: `${series.label} (${series.unit})`,
          stroke: series.color,
          width: 1.5,
          fill: `${series.color}${series.key === "alt" ? "33" : "14"}`,
          spanGaps: false,
          value: (_u, v) => formatValue(v, series.format),
        },
      ],
      hooks: {
        ready: [
          () => {
            ready = true;
          },
        ],
        setCursor: [(u) => latest.current.onHover(u.cursor.idx ?? null)],
        setScale: [
          (u, key) => {
            if (key !== "x" || !ready) return;
            const { min, max } = u.scales.x;
            if (min != null && max != null) latest.current.onRange([min, max]);
          },
        ],
      },
    };

    const plot = new uPlot(opts, [t, series.values as (number | null)[]] as uPlot.AlignedData, container);
    plotRef.current = plot;
    const r = latest.current.range;
    if (r) plot.setScale("x", { min: r[0], max: r[1] });
    const resize = new ResizeObserver(() => plot.setSize({ width: container.clientWidth, height: HEIGHT }));
    resize.observe(container);
    return () => {
      resize.disconnect();
      plot.destroy();
      plotRef.current = null;
    };
  }, [t, series, theme]);

  // follow the shared selection (lap click, another chart, reset)
  useEffect(() => {
    const u = plotRef.current;
    if (!u || t.length === 0) return;
    const [min, max] = range ?? [t[0], t[t.length - 1]];
    const cur = u.scales.x;
    if (cur.min == null || cur.max == null || Math.abs(cur.min - min) > 0.5 || Math.abs(cur.max - max) > 0.5) {
      u.setScale("x", { min, max });
    }
  }, [range, t]);

  // put the cursor where the map was clicked
  useEffect(() => {
    const u = plotRef.current;
    if (!u || !cursor) return;
    const x = t[cursor.idx];
    if (x === undefined || u.scales.x.min == null || x < u.scales.x.min || x > u.scales.x.max!) return;
    u.setCursor({ left: u.valToPos(x, "x"), top: u.over.clientHeight / 2 });
  }, [cursor, t]);

  return <div ref={el} className="text-muted-foreground w-full text-xs" />;
}

/** Stacked uPlot charts with one shared cursor and one shared selection (drag to select, double-click to reset). */
export function StreamCharts({
  t,
  series,
  range,
  cursor,
  onHover,
  onRange,
}: {
  t: number[];
  series: ChartSeries[];
  range: TimeRange;
  cursor: { idx: number; n: number } | null;
  onHover: (idx: number | null) => void;
  onRange: (r: TimeRange) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {series.map((s, i) => (
        // only the first chart answers map clicks; uPlot sync moves the others
        <Chart key={s.key} t={t} series={s} range={range} cursor={i === 0 ? cursor : null} onHover={onHover} onRange={onRange} />
      ))}
    </div>
  );
}
