/**
 * Training-load and aerobic-efficiency metrics from heart rate (and speed).
 * All functions take columnar streams: t in seconds, values aligned with t.
 */

/** Gaps longer than this are a pause and are skipped. */
const MAX_GAP_S = 30;

/** Banister weighting factor: 1.92 for men, 1.67 for women (Banister 1991). */
export const BANISTER_K = { male: 1.92, female: 1.67 } as const;
const BANISTER_A = { male: 0.64, female: 0.86 } as const;
export type BanisterSex = keyof typeof BANISTER_K;

/**
 * Banister TRIMP = Σ Δt[min] · HRr · a · e^(k·HRr), HRr = (HR − rest) / (max − rest).
 * HR below rest counts as 0.
 */
export function banisterTrimp(
  t: number[],
  hr: (number | null)[] | undefined,
  hrRest: number,
  hrMax: number,
  sex: BanisterSex = "male",
): number {
  if (!hr || hrMax <= hrRest) return 0;
  const a = BANISTER_A[sex];
  const k = BANISTER_K[sex];
  let sum = 0;
  for (let i = 1; i < t.length; i++) {
    const dt = t[i] - t[i - 1];
    if (dt <= 0 || dt > MAX_GAP_S) continue;
    const h0 = hr[i - 1];
    const h1 = hr[i];
    if (h0 == null || h1 == null) continue;
    const r = Math.min(1, Math.max(0, ((h0 + h1) / 2 - hrRest) / (hrMax - hrRest)));
    sum += (dt / 60) * r * a * Math.exp(k * r);
  }
  return sum;
}

/** TRIMP of one hour at LTHR – the reference for hrTSS = 100. */
export function trimpOneHourAtThreshold(lthr: number, hrRest: number, hrMax: number, sex: BanisterSex = "male"): number {
  const r = Math.min(1, Math.max(0, (lthr - hrRest) / (hrMax - hrRest)));
  return 60 * r * BANISTER_A[sex] * Math.exp(BANISTER_K[sex] * r);
}

/** hrTSS: TRIMP relative to one hour at threshold heart rate, ×100. */
export function hrTss(trimp: number, lthr: number, hrRest: number, hrMax: number, sex: BanisterSex = "male"): number {
  const ref = trimpOneHourAtThreshold(lthr, hrRest, hrMax, sex);
  return ref > 0 ? (trimp / ref) * 100 : 0;
}

type Half = { avgHr: number; avgSpeed: number | null; seconds: number };

/**
 * Split the recorded time into two halves of equal duration and average HR and
 * speed in each (time-weighted, pauses skipped). Speeds under 0.5 m/s count as standing.
 */
export function halves(t: number[], hr: (number | null)[], speed?: (number | null)[]): [Half, Half] | null {
  const segs: { dt: number; hr: number; speed: number | null }[] = [];
  for (let i = 1; i < t.length; i++) {
    const dt = t[i] - t[i - 1];
    if (dt <= 0 || dt > MAX_GAP_S) continue;
    const h = hr[i];
    if (h == null) continue;
    const s = speed?.[i] ?? null;
    if (speed && (s == null || s < 0.5)) continue;
    segs.push({ dt, hr: h, speed: s });
  }
  const total = segs.reduce((a, s) => a + s.dt, 0);
  if (total < 20 * 60) return null; // too short to say anything
  const acc = [
    { hr: 0, sp: 0, dt: 0 },
    { hr: 0, sp: 0, dt: 0 },
  ];
  let elapsed = 0;
  for (const s of segs) {
    const k = elapsed + s.dt / 2 < total / 2 ? 0 : 1;
    acc[k].hr += s.hr * s.dt;
    acc[k].sp += (s.speed ?? 0) * s.dt;
    acc[k].dt += s.dt;
    elapsed += s.dt;
  }
  const out = acc.map((a) => ({ avgHr: a.hr / a.dt, avgSpeed: speed ? a.sp / a.dt : null, seconds: a.dt }));
  return [out[0], out[1]];
}

/** Efficiency factor: metres per minute per heartbeat (higher = fitter at the same effort). */
export function efficiencyFactor(avgSpeed: number, avgHr: number): number {
  return avgHr > 0 ? (avgSpeed * 60) / avgHr : 0;
}

/**
 * Aerobic decoupling (Pa:HR) in %: how much the speed/HR ratio drops from the
 * first to the second half. Under ~5 % means good aerobic endurance.
 */
export function aerobicDecoupling(h: [Half, Half]): number | null {
  const [a, b] = h;
  if (a.avgSpeed == null || b.avgSpeed == null) return null;
  const ef1 = efficiencyFactor(a.avgSpeed, a.avgHr);
  const ef2 = efficiencyFactor(b.avgSpeed, b.avgHr);
  return ef1 > 0 ? ((ef1 - ef2) / ef1) * 100 : null;
}

/** Cardiac drift in %: rise of average heart rate from the first to the second half. */
export function cardiacDrift(h: [Half, Half]): number {
  return ((h[1].avgHr - h[0].avgHr) / h[0].avgHr) * 100;
}
