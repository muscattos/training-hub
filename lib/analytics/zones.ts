/**
 * Heart-rate zones. A zone set is stored as the lower bound (bpm) of Z1..Z5;
 * anything below Z1 counts as "Z0" (rest / warm-up), like Garmin does.
 * A sample belongs to zone k when lower[k] <= hr < lower[k+1] (verified against
 * Garmin's own time-in-zone on real FIT files).
 */

export type ZoneModel = "hrmax" | "hrr" | "lthr";

export type Physiology = {
  hrMax: number | null;
  hrRest: number | null;
  lthr: number | null;
};

export const ZONE_NAMES = ["Z0", "Z1", "Z2", "Z3", "Z4", "Z5"] as const;

export const ZONE_LABELS: Record<(typeof ZONE_NAMES)[number], string> = {
  Z0: "pod Z1",
  Z1: "Z1 regenerace",
  Z2: "Z2 základní vytrvalost",
  Z3: "Z3 tempo",
  Z4: "Z4 práh",
  Z5: "Z5 maximum",
};

/** Percentages for the lower bound of Z1..Z5. */
const PCT: Record<ZoneModel, number[]> = {
  hrmax: [0.5, 0.6, 0.7, 0.8, 0.9],
  hrr: [0.5, 0.6, 0.7, 0.8, 0.9],
  // Friel running zones: Z1 < 85 %, Z2 85–89 %, Z3 90–94 %, Z4 95–99 %, Z5 ≥ 100 % LTHR
  lthr: [0, 0.85, 0.9, 0.95, 1.0],
};

/** Which physiology values a model needs. */
export function missingForModel(model: ZoneModel, p: Physiology): string[] {
  const missing: string[] = [];
  if ((model === "hrmax" || model === "hrr") && !p.hrMax) missing.push("HRmax");
  if (model === "hrr" && !p.hrRest) missing.push("klidový tep");
  if (model === "lthr" && !p.lthr) missing.push("LTHR");
  return missing;
}

/** Lower bounds (bpm) of Z1..Z5 for a model, or null when inputs are missing. */
export function zoneLowerBounds(model: ZoneModel, p: Physiology): number[] | null {
  if (missingForModel(model, p).length > 0) return null;
  const pct = PCT[model];
  switch (model) {
    case "hrmax":
      return pct.map((x) => Math.round(x * p.hrMax!));
    case "hrr":
      return pct.map((x) => Math.round(p.hrRest! + x * (p.hrMax! - p.hrRest!)));
    case "lthr":
      return pct.map((x) => Math.round(x * p.lthr!));
  }
}

export function zoneIndex(hr: number, lowerBounds: number[]): number {
  let k = 0;
  while (k < lowerBounds.length && hr >= lowerBounds[k]) k++;
  return k; // 0 = below Z1, 5 = Z5
}

/** Gaps longer than this are treated as a pause and not counted. */
const MAX_GAP_S = 30;

/**
 * Seconds spent in Z0..Z5. Each interval between two samples is split half/half
 * between the zones of its endpoints (FIT "smart recording" stores a sample every
 * few seconds). On real files this matches Garmin within ~30 s per zone.
 */
export function timeInZones(t: number[], hr: (number | null)[] | undefined, lowerBounds: number[]): number[] {
  const out = new Array(lowerBounds.length + 1).fill(0);
  if (!hr) return out;
  for (let i = 1; i < t.length; i++) {
    const dt = t[i] - t[i - 1];
    if (dt <= 0 || dt > MAX_GAP_S) continue;
    const a = hr[i - 1];
    const b = hr[i];
    if (a == null || b == null) continue;
    out[zoneIndex(a, lowerBounds)] += dt / 2;
    out[zoneIndex(b, lowerBounds)] += dt / 2;
  }
  return out;
}
