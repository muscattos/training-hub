"use client";

import { useEffect, useRef } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { useThemeVersion } from "@/lib/use-theme-version";
import type { ChartSeries } from "@/lib/activities/chart-series";

const SYNC_KEY = "activity-streams";

function formatClock(totalSeconds: number): string {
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

function Chart({
  t,
  series,
  onHover,
}: {
  t: number[];
  series: ChartSeries;
  onHover: (idx: number | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const theme = useThemeVersion();
  const onHoverRef = useRef(onHover);
  useEffect(() => {
    onHoverRef.current = onHover;
  }, [onHover]);

  useEffect(() => {
    const container = el.current;
    if (!container) return;
    const css = getComputedStyle(container);
    const axisColor = css.getPropertyValue("color") || "#6b7280";
    const gridColor = "rgba(127,127,127,0.15)";

    const opts: uPlot.Options = {
      width: container.clientWidth,
      height: 140,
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
          incrs: [60, 120, 300, 600, 900, 1200, 1800, 3600, 7200],
          values: (_u, splits) => splits.map(formatClock),
        },
        {
          stroke: axisColor,
          grid: { stroke: gridColor },
          ticks: { stroke: gridColor },
          size: 56,
          ...(series.format === "pace" ? { incrs: [15, 30, 60, 120, 300, 600] } : {}),
          values: (_u, splits) => splits.map((v) => formatValue(v, series.format)),
        },
      ],
      series: [
        { label: "Čas", value: (_u, v) => (v === null ? "–" : formatClock(v)) },
        {
          label: `${series.label} (${series.unit})`,
          stroke: series.color,
          width: 1.5,
          fill: series.key === "alt" ? `${series.color}22` : undefined,
          spanGaps: false,
          value: (_u, v) => formatValue(v, series.format),
        },
      ],
      hooks: {
        setCursor: [(u) => onHoverRef.current(u.cursor.idx ?? null)],
      },
    };

    const plot = new uPlot(opts, [t, series.values as (number | null)[]] as uPlot.AlignedData, container);
    const resize = new ResizeObserver(() => plot.setSize({ width: container.clientWidth, height: 140 }));
    resize.observe(container);
    return () => {
      resize.disconnect();
      plot.destroy();
    };
  }, [t, series, theme]);

  return <div ref={el} className="text-muted-foreground w-full text-xs" />;
}

/** Stacked uPlot charts with one shared cursor; drag to zoom, double-click to reset. */
export function StreamCharts({
  t,
  series,
  onHover,
}: {
  t: number[];
  series: ChartSeries[];
  onHover: (idx: number | null) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {series.map((s) => (
        <Chart key={s.key} t={t} series={s} onHover={onHover} />
      ))}
    </div>
  );
}
