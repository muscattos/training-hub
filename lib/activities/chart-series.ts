import { SERIES } from "@/lib/design/palette";
import type { Streams } from "@/lib/fit/types";
import { usesPace } from "./display";
import { gapSeries } from "@/lib/analytics/efforts";
import { gradeSeries } from "@/lib/analytics/rucking";

export type ChartSeries = {
  key: string;
  label: string;
  unit: string;
  color: string;
  /** Values aligned with `t`; null = gap. */
  values: (number | null)[];
  /** Lower is better (pace): draw the axis inverted. */
  invert?: boolean;
  /** Fixed y range; used for pace so a slow start does not flatten the chart. */
  range?: [number, number];
  /** How to show a value in the legend. */
  format: "int" | "dec1" | "pace";
};

/** Slower than 20 min/km counts as standing still and is hidden from the pace chart. */
const MIN_PACE_SPEED = 1000 / (20 * 60);

const has = (v?: (number | null)[]) => Boolean(v && v.some((x) => x !== null));

/**
 * Pick the charts that make sense for one activity. Only series present in the
 * file are returned, so a karate session without GPS gets just heart rate.
 */
export function buildChartSeries(streams: Streams, sport: string): ChartSeries[] {
  const out: ChartSeries[] = [];
  const pace = usesPace(sport);

  if (has(streams.hr)) {
    out.push({ key: "hr", label: "Tep", unit: "bpm", color: SERIES.red, values: streams.hr!, format: "int" });
  }
  if (has(streams.speed)) {
    const paceValues = streams.speed!.map((v) => (v !== null && v >= MIN_PACE_SPEED ? 1000 / v : null));
    out.push(
      pace
        ? {
            key: "pace",
            label: "Tempo",
            unit: "/km",
            color: SERIES.blue,
            values: paceValues,
            invert: true,
            range: robustRange(paceValues, 30),
            format: "pace",
          }
        : {
            key: "speed",
            label: "Rychlost",
            unit: "km/h",
            color: SERIES.blue,
            values: streams.speed!.map((v) => (v === null ? null : v * 3.6)),
            format: "dec1",
          },
    );
  }
  // Grade-adjusted pace for foot sports on hilly ground
  if (pace && sport === "running" && has(streams.speed) && has(streams.alt) && has(streams.dist)) {
    const gap = gapSeries(streams.speed!, gradeSeries(streams.dist!, streams.alt!));
    const gapPace = gap.map((v) => (v !== null && v >= MIN_PACE_SPEED ? 1000 / v : null));
    out.push({
      key: "gap",
      label: "GAP (tempo upravené na sklon)",
      unit: "/km",
      color: SERIES.violet,
      values: gapPace,
      invert: true,
      range: robustRange(gapPace, 30),
      format: "pace",
    });
  }
  if (has(streams.alt)) {
    out.push({ key: "alt", label: "Nadmořská výška", unit: "m", color: SERIES.green, values: streams.alt!, format: "int" });
  }
  if (has(streams.cad)) {
    out.push({
      key: "cad",
      label: "Kadence",
      unit: pace ? "kroků/min" : "ot/min",
      color: SERIES.magenta,
      values: streams.cad!,
      format: "int",
    });
  }
  if (has(streams.power)) {
    out.push({ key: "power", label: "Výkon", unit: "W", color: SERIES.orange, values: streams.power!, format: "int" });
  }
  if (has(streams.gct)) {
    out.push({ key: "gct", label: "Kontaktní doba (GCT)", unit: "ms", color: SERIES.aqua, values: streams.gct!, format: "int" });
  }
  if (has(streams.vo)) {
    out.push({
      key: "vo",
      label: "Vertikální oscilace",
      unit: "cm",
      color: SERIES.aqua,
      values: streams.vo!.map((v) => (v === null ? null : v / 10)),
      format: "dec1",
    });
  }
  if (has(streams.vr)) {
    out.push({ key: "vr", label: "Vertikální poměr", unit: "%", color: SERIES.green, values: streams.vr!, format: "dec1" });
  }
  if (has(streams.stepLen)) {
    out.push({
      key: "stepLen",
      label: "Délka kroku",
      unit: "m",
      color: SERIES.yellow,
      values: streams.stepLen!.map((v) => (v === null ? null : v / 1000)),
      format: "dec1",
    });
  }
  if (has(streams.gctBal)) {
    out.push({ key: "gctBal", label: "Balance GCT (levá)", unit: "%", color: SERIES.magenta, values: streams.gctBal!, format: "dec1" });
  }
  return out;
}

/** Track points with coordinates, keeping the index into the streams for chart ↔ map sync. */
export function trackPoints(streams: Streams): { idx: number; lat: number; lon: number; hr: number | null }[] {
  const { lat, lon, hr } = streams;
  if (!lat || !lon) return [];
  const pts: { idx: number; lat: number; lon: number; hr: number | null }[] = [];
  for (let i = 0; i < streams.t.length; i++) {
    const la = lat[i];
    const lo = lon[i];
    if (la !== null && lo !== null && la !== undefined && lo !== undefined) {
      pts.push({ idx: i, lat: la, lon: lo, hr: hr?.[i] ?? null });
    }
  }
  return pts;
}

/**
 * Y range from the 2nd to 98th percentile plus padding, so a few outliers
 * (GPS jumps, the first seconds of a run) do not squash the useful part.
 */
export function robustRange(values: (number | null)[], pad: number): [number, number] | undefined {
  const v = values.filter((x): x is number => x !== null && Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return undefined;
  const lo = v[Math.floor((v.length - 1) * 0.02)];
  const hi = v[Math.ceil((v.length - 1) * 0.98)];
  return [Math.max(0, lo - pad), hi + pad];
}
