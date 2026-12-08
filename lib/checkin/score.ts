import { STATUS_HEX } from "@/lib/design/palette";
import { addDays } from "@/lib/calendar/dates";
import { regionLabel, TISSUE_LABEL, type Tissue } from "./body";

/** One pain marked on the body map. */
export type Pain = { region: string; tissue: Tissue; intensity: number; note?: string | null };

/** What the athlete answers. Scales are 1–5 as asked (see SCALES for direction). */
export type CheckinValues = {
  sleep_quality: number;
  fatigue: number;
  soreness: number;
  stress: number;
  mood: number;
  motivation: number;
  sleep_hours: number | null;
  resting_hr: number | null;
  weight_kg: number | null;
  pains: Pain[];
  note: string | null;
};

export type Checkin = CheckinValues & { date: string };

export type ScaleKey = "sleep_quality" | "fatigue" | "soreness" | "stress" | "mood" | "motivation";

/**
 * Subjective items, their weight in the score and whether 5 is the best answer.
 * Weights sum to 1. Sleep and fatigue weigh most: they track overreaching best
 * in wellness questionnaires (Hooper index, Saw et al. 2016).
 */
export const SCALES: { key: ScaleKey; weight: number; higherIsBetter: boolean }[] = [
  { key: "sleep_quality", weight: 0.22, higherIsBetter: true },
  { key: "fatigue", weight: 0.22, higherIsBetter: false },
  { key: "soreness", weight: 0.18, higherIsBetter: false },
  { key: "stress", weight: 0.14, higherIsBetter: false },
  { key: "mood", weight: 0.12, higherIsBetter: true },
  { key: "motivation", weight: 0.12, higherIsBetter: true },
];

/** 0 (worst) … 1 (best) for one 1–5 answer. */
export function goodness(value: number, higherIsBetter: boolean): number {
  const v = Math.min(5, Math.max(1, value));
  return higherIsBetter ? (v - 1) / 4 : (5 - v) / 4;
}

const TISSUE_FACTOR: Record<Tissue, number> = { muscle: 1, tendon: 1.4, joint: 1.4, bone: 1.6 };

/** Points lost for pain: the worst pain counts fully (cap 20), every other one 1.5 points (cap 4). */
export function painPenalty(pains: Pain[]): number {
  if (pains.length === 0) return 0;
  const worst = Math.max(...pains.map((p) => p.intensity * 2 * TISSUE_FACTOR[p.tissue]));
  return Math.min(20, worst) + Math.min(4, 1.5 * (pains.length - 1));
}

export function sleepHoursPenalty(hours: number | null): number {
  if (hours == null) return 0;
  if (hours < 5) return 8;
  if (hours < 6) return 5;
  if (hours < 7) return 2;
  return 0;
}

/** Morning resting HR above the athlete's own recent average is an early sign of fatigue or illness. */
export function restingHrPenalty(rhr: number | null, baseline: number | null): number {
  if (rhr == null || baseline == null) return 0;
  const d = rhr - baseline;
  if (d >= 10) return 10;
  if (d >= 7) return 6;
  if (d >= 4) return 3;
  return 0;
}

/** Night signals from the watch (daily_health). Any of them may be missing. */
export type WatchSignals = {
  resting_hr?: number | null;
  hrv_ms?: number | null;
  hrv_weekly_ms?: number | null;
  body_battery?: number | null;
};

/**
 * Last night's HRV below the athlete's 7-day average points to incomplete recovery
 * (HRV-guided training, Plews et al. 2013). Uses Garmin's own weekly average.
 */
export function hrvPenalty(hrv: number | null | undefined, weekly: number | null | undefined): number {
  if (!hrv || !weekly) return 0;
  const ratio = hrv / weekly;
  if (ratio < 0.7) return 10;
  if (ratio < 0.8) return 6;
  if (ratio < 0.9) return 3;
  return 0;
}

/** Body Battery at its daily peak (≈ after the night): a poorly recharged morning costs a few points. */
export function bodyBatteryPenalty(bb: number | null | undefined): number {
  if (bb == null) return 0;
  if (bb < 25) return 8;
  if (bb < 40) return 5;
  if (bb < 55) return 2;
  return 0;
}

export type ScorePart = { label: string; points: number };
export type Readiness = { score: number; wellness: number; parts: ScorePart[] };

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Readiness 0–100: weighted wellness from the six answers, minus points for pain,
 * short sleep, elevated resting HR and (from the watch) low HRV and Body Battery.
 * Every part is returned so the UI can explain the number.
 */
export function computeReadiness(c: CheckinValues, rhrBaseline: number | null = null, watch: WatchSignals | null = null): Readiness {
  const wellness = 100 * SCALES.reduce((s, q) => s + q.weight * goodness(c[q.key], q.higherIsBetter), 0);
  const parts: ScorePart[] = [{ label: "Pocity", points: round1(wellness) }];
  const pain = painPenalty(c.pains);
  if (pain) parts.push({ label: "Bolest", points: -round1(pain) });
  const sleep = sleepHoursPenalty(c.sleep_hours);
  if (sleep) parts.push({ label: "Krátký spánek", points: -sleep });
  const rhr = restingHrPenalty(c.resting_hr ?? watch?.resting_hr ?? null, rhrBaseline);
  if (rhr) parts.push({ label: "Zvýšený klidový tep", points: -rhr });
  const hrv = hrvPenalty(watch?.hrv_ms, watch?.hrv_weekly_ms);
  if (hrv) parts.push({ label: "HRV pod průměrem", points: -hrv });
  const bb = bodyBatteryPenalty(watch?.body_battery);
  if (bb) parts.push({ label: "Nízká Body Battery", points: -bb });
  const score = Math.round(Math.min(100, Math.max(0, wellness - pain - sleep - rhr - hrv - bb)));
  return { score, wellness: round1(wellness), parts };
}

export type Level = "green" | "amber" | "red";

export const LEVEL_THRESHOLDS = { green: 65, amber: 45 } as const;

export function readinessLevel(score: number): Level {
  if (score >= LEVEL_THRESHOLDS.green) return "green";
  if (score >= LEVEL_THRESHOLDS.amber) return "amber";
  return "red";
}

export const LEVEL_LABEL: Record<Level, string> = {
  green: "Připravený",
  amber: "Opatrně",
  red: "Spíš odpočinek",
};

/** Theme-aware colour per level (CSS variables: usable in style, SVG attributes and color-mix). */
export const LEVEL_COLOR: Record<Level, string> = { green: "var(--success)", amber: "var(--warning)", red: "var(--destructive)" };

/** The same levels as hex, for the e-mail (no CSS variables there). */
export const LEVEL_HEX: Record<Level, string> = { green: STATUS_HEX.success, amber: STATUS_HEX.warning, red: STATUS_HEX.danger };

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Days used for the personal baseline and how many check-ins it needs to mean anything. */
export const BASELINE_DAYS = 28;
export const MIN_BASELINE = 5;
const MIN_RHR_BASELINE = 3;

export type ReadinessDay = {
  date: string;
  score: number;
  level: Level;
  /** Mean score of the 28 days before (null until there are 5 check-ins). */
  baseline: number | null;
  rhrBaseline: number | null;
  readiness: Readiness;
  checkin: Checkin;
  watch: WatchSignals | null;
};

/**
 * Scores for every check-in, each against its own history: resting HR and score
 * baselines use only the 28 days *before* that day, so a bad morning does not
 * lower the bar it is compared with.
 */
export function readinessSeries(checkins: Checkin[], watch: Map<string, WatchSignals> = new Map()): ReadinessDay[] {
  const sorted = [...checkins].sort((a, b) => a.date.localeCompare(b.date));
  // Resting HR per day: the athlete's own entry wins, the watch fills gaps (also days without a check-in).
  const rhrByDay = new Map<string, number>();
  for (const [d, w] of watch) if (w.resting_hr) rhrByDay.set(d, w.resting_hr);
  for (const c of sorted) if (c.resting_hr != null) rhrByDay.set(c.date, c.resting_hr);
  const out: ReadinessDay[] = [];
  for (const c of sorted) {
    const from = addDays(c.date, -BASELINE_DAYS);
    const rhrs = [...rhrByDay].filter(([d]) => d >= from && d < c.date).map(([, v]) => v);
    const rhrBaseline = rhrs.length >= MIN_RHR_BASELINE ? mean(rhrs) : null;
    const w = watch.get(c.date) ?? null;
    const readiness = computeReadiness(c, rhrBaseline, w);
    const priorScores = out.filter((d) => d.date >= from).map((d) => d.score);
    out.push({
      date: c.date,
      score: readiness.score,
      level: readinessLevel(readiness.score),
      baseline: priorScores.length >= MIN_BASELINE ? round1(mean(priorScores)) : null,
      rhrBaseline: rhrBaseline == null ? null : round1(rhrBaseline),
      readiness,
      checkin: c,
      watch: w,
    });
  }
  return out;
}

export type Alert = { kind: "drop" | "streak" | "low" | "pain" | "rhr" | "sleep" | "hrv" | "battery"; severity: "warn" | "info"; text: string };

/** Drop vs. own average that is worth a "consider an easier day" note. */
export const DROP_POINTS = 12;
const STREAK_POINTS = 7;

/** Warnings for one day, given the series up to and including it. */
export function readinessAlerts(series: ReadinessDay[], date: string): Alert[] {
  const i = series.findIndex((d) => d.date === date);
  if (i < 0) return [];
  const day = series[i];
  const alerts: Alert[] = [];
  const { checkin: c } = day;

  if (day.baseline != null && day.score <= day.baseline - DROP_POINTS) {
    alerts.push({
      kind: "drop",
      severity: "warn",
      text: `Připravenost je o ${Math.round(day.baseline - day.score)} bodů pod tvým průměrem (${Math.round(day.baseline)}). Zvaž lehčí den.`,
    });
  } else if (day.level === "red") {
    alerts.push({ kind: "low", severity: "warn", text: "Nízká připravenost. Zvaž lehčí den nebo volno." });
  }

  // Three mornings in a row clearly below average (consecutive calendar days).
  const last3 = series.slice(Math.max(0, i - 2), i + 1);
  if (
    last3.length === 3 &&
    last3[0].date === addDays(date, -2) &&
    last3[1].date === addDays(date, -1) &&
    last3.every((d) => d.baseline != null && d.score <= d.baseline - STREAK_POINTS)
  ) {
    alerts.push({ kind: "streak", severity: "warn", text: "Třetí den po sobě pod průměrem. Únava se sčítá, zvaž odlehčení." });
  }

  for (const p of c.pains) {
    const structural = p.tissue !== "muscle";
    if ((structural && p.intensity >= 5) || p.intensity >= 7) {
      alerts.push({
        kind: "pain",
        severity: "warn",
        text: `${regionLabel(p.region)}: ${TISSUE_LABEL[p.tissue].toLowerCase()}, bolest ${p.intensity}/10.${
          structural ? " Šlachy, klouby a kosti nepřetěžuj, uprav trénink." : " Uprav trénink podle bolesti."
        }`,
      });
    }
  }

  const rhr = c.resting_hr ?? day.watch?.resting_hr ?? null;
  if (rhr != null && day.rhrBaseline != null && rhr - day.rhrBaseline >= 7) {
    alerts.push({
      kind: "rhr",
      severity: "warn",
      text: `Klidový tep ${rhr} je o ${Math.round(rhr - day.rhrBaseline)} tepů nad průměrem. Může jít o únavu nebo nástup nemoci.`,
    });
  }
  const w = day.watch;
  if (w?.hrv_ms && w.hrv_weekly_ms && w.hrv_ms / w.hrv_weekly_ms < 0.8) {
    alerts.push({
      kind: "hrv",
      severity: "warn",
      text: `HRV ${Math.round(w.hrv_ms)} ms je o ${Math.round((1 - w.hrv_ms / w.hrv_weekly_ms) * 100)} % pod týdenním průměrem (${Math.round(w.hrv_weekly_ms)} ms). Tělo se ještě nezotavilo.`,
    });
  }
  if (w?.body_battery != null && w.body_battery < 25) {
    alerts.push({ kind: "battery", severity: "info", text: `Body Battery se přes noc nabila jen na ${w.body_battery}.` });
  }
  if (c.sleep_hours != null && c.sleep_hours < 6) {
    alerts.push({ kind: "sleep", severity: "info", text: `Jen ${formatHours(c.sleep_hours)} spánku.` });
  }
  return alerts;
}

export function formatHours(h: number): string {
  const total = Math.round(h * 60);
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
}

export type Trend = {
  /** Mean of the last 7 calendar days that have a check-in (null if none). */
  avg7: number | null;
  baseline: number | null;
  days: { date: string; score: number | null; level: Level | null }[];
};

/** The last 7 calendar days ending at `today`, with gaps for days without a check-in. */
export function weekTrend(series: ReadinessDay[], today: string): Trend {
  const byDate = new Map(series.map((d) => [d.date, d]));
  const days = Array.from({ length: 7 }, (_, k) => {
    const date = addDays(today, k - 6);
    const d = byDate.get(date);
    return { date, score: d?.score ?? null, level: d?.level ?? null };
  });
  const scores = days.map((d) => d.score).filter((v): v is number => v != null);
  const from = addDays(today, -BASELINE_DAYS);
  const base = series.filter((d) => d.date >= from && d.date < addDays(today, -6)).map((d) => d.score);
  const allBase = base.length >= MIN_BASELINE ? base : series.filter((d) => d.date >= from && d.date <= today).map((d) => d.score);
  return {
    avg7: scores.length ? round1(mean(scores)) : null,
    baseline: allBase.length >= MIN_BASELINE ? round1(mean(allBase)) : null,
    days,
  };
}

/** One-line summary for the calendar tooltip: "Připravenost 72 · Opatrně · Pravé lýtko 4/10". */
export function checkinTooltip(d: ReadinessDay): string {
  const parts = [`Připravenost ${d.score}`, LEVEL_LABEL[d.level]];
  for (const p of d.checkin.pains) parts.push(`${regionLabel(p.region)} ${p.intensity}/10`);
  return parts.join(" · ");
}
