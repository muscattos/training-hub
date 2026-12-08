"use client";

import { SERIES, ZONE_COLORS } from "@/lib/design/palette";
import { useEffect, useMemo, useRef, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { useThemeVersion } from "@/lib/use-theme-version";

export type FitnessPoint = { day: string; ctl: number; atl: number; tsb: number };

const toUnix = (day: string) => Date.parse(`${day}T12:00:00Z`) / 1000;
const czDate = (v: number) => new Date(v * 1000).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });
const dateAxis = (u: uPlot, vals: number[]) => vals.map(czDate);

/** Fitness (CTL), fatigue (ATL) and form (TSB) over time. */
export function FitnessChart({ data }: { data: FitnessPoint[] }) {
  const el = useRef<HTMLDivElement>(null);
  const theme = useThemeVersion();
  useEffect(() => {
    const container = el.current;
    if (!container || data.length === 0) return;
    const axisColor = getComputedStyle(container).color || ZONE_COLORS[0];
    const grid = { stroke: "rgba(127,127,127,0.15)" };
    const fmt = (v: number | null) => (v == null ? "–" : Math.round(v).toString());
    const plot = new uPlot(
      {
        width: container.clientWidth,
        height: 220,
        legend: { show: true },
        cursor: { drag: { x: false, y: false } },
        scales: { x: { time: true } },
        axes: [
          { stroke: axisColor, grid, values: dateAxis },
          { stroke: axisColor, grid, size: 40 },
        ],
        series: [
          { label: "Den", value: (_u, v) => (v == null ? "–" : new Date(v * 1000).toLocaleDateString("cs-CZ")) },
          { label: "Fitness (CTL)", stroke: SERIES.blue, width: 2, value: (_u, v) => fmt(v) },
          { label: "Únava (ATL)", stroke: SERIES.orange, width: 1.5, value: (_u, v) => fmt(v) },
          { label: "Forma (TSB)", stroke: SERIES.green, width: 1.5, dash: [4, 4], value: (_u, v) => fmt(v) },
        ],
      },
      [data.map((d) => toUnix(d.day)), data.map((d) => d.ctl), data.map((d) => d.atl), data.map((d) => d.tsb)],
      container,
    );
    const ro = new ResizeObserver(() => plot.setSize({ width: container.clientWidth, height: 220 }));
    ro.observe(container);
    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [data, theme]);
  return <div ref={el} className="text-muted-foreground w-full" />;
}

/** Efficiency factor of runs (higher = faster at the same heart rate). */
export function EfChart({ data }: { data: { day: string; ef: number }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const theme = useThemeVersion();
  useEffect(() => {
    const container = el.current;
    if (!container || data.length === 0) return;
    const axisColor = getComputedStyle(container).color || ZONE_COLORS[0];
    const grid = { stroke: "rgba(127,127,127,0.15)" };
    const plot = new uPlot(
      {
        width: container.clientWidth,
        height: 160,
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
        scales: { x: { time: true } },
        axes: [
          { stroke: axisColor, grid, values: dateAxis },
          { stroke: axisColor, grid, size: 40, values: (_u, vals) => vals.map((v) => v.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })) },
        ],
        series: [{}, { label: "EF", stroke: SERIES.blue, width: 1.5, points: { show: true, size: 6 } }],
      },
      [data.map((d) => toUnix(d.day)), data.map((d) => d.ef)],
      container,
    );
    const ro = new ResizeObserver(() => plot.setSize({ width: container.clientWidth, height: 160 }));
    ro.observe(container);
    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [data, theme]);
  return <div ref={el} className="text-muted-foreground w-full" />;
}

const PERIODS = [30, 90, 180] as const;

/** Fitness chart with a 30 / 90 / 180 day switch. */
export function FitnessPanel({ data }: { data: FitnessPoint[] }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(90);
  const shown = useMemo(() => data.slice(-(days + 1)), [data, days]);
  return (
    <div className="flex flex-col gap-2">
      <Segmented
        value={days}
        options={PERIODS.map((p) => ({ value: p, label: `${p} dní` }))}
        onChange={setDays}
        label="Období grafu zátěže"
      />
      <FitnessChart data={shown} />
    </div>
  );
}
