/**
 * Tests measured on both sides (L/P). The program marks them in the protocol text ("…, L/P."), so no extra
 * column in the xlsx is needed. Results are stored one row per side (`test_results.side` = 'L' | 'R').
 */

export type Side = "L" | "R";
export type SideResult = { date: string; value: number | null; side?: Side | null };
export type SidePair = { date: string; L: number | null; R: number | null };
/** Asymmetry limit from the protocol: "asymetrie L/P ≤10 %" → percent, "asymetrie ≤1 cm" → absolute. */
export type AsymmetryLimit = { value: number; kind: "percent" | "absolute"; unit: string };

export const SIDE_LABEL: Record<Side, string> = { L: "L", R: "P" };

/** True when the protocol says the test is done on the left and the right side ("L/P"). */
export function isBilateral(protocol: string | null | undefined): boolean {
  return !!protocol && /(^|[^\p{L}])L\/P([^\p{L}]|$)/u.test(protocol);
}

/** Reads the asymmetry limit from the protocol text, or null when the program does not set one. */
export function asymmetryLimit(protocol: string | null | undefined): AsymmetryLimit | null {
  if (!protocol) return null;
  const m = protocol.match(/asymetri\p{L}*(?:\s+L\/P)?\s*≤\s*(\d+(?:[.,]\d+)?)\s*(%|[\p{L}°]+)/u);
  if (!m) return null;
  const value = Number(m[1].replace(",", "."));
  return m[2] === "%" ? { value, kind: "percent", unit: "%" } : { value, kind: "absolute", unit: m[2] };
}

/** One row per date with the left and the right value (the latest entry of the day wins). */
export function pairBySide(results: SideResult[]): SidePair[] {
  const byDate = new Map<string, SidePair>();
  for (const r of results) {
    if (r.side !== "L" && r.side !== "R") continue;
    const row = byDate.get(r.date) ?? { date: r.date, L: null, R: null };
    row[r.side] = r.value;
    byDate.set(r.date, row);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Difference between the sides. `percent` is relative to the better (larger absolute) side, the usual way
 * of writing L/P asymmetry; `absolute` is the plain difference in the test's unit.
 */
export function asymmetry(l: number, r: number): { absolute: number; percent: number } {
  const absolute = Math.abs(l - r);
  const base = Math.max(Math.abs(l), Math.abs(r));
  return { absolute, percent: base ? (absolute / base) * 100 : 0 };
}

/** Whether a pair is over the program's limit. Null when a side is missing or the program sets no limit. */
export function overLimit(pair: Pick<SidePair, "L" | "R">, limit: AsymmetryLimit | null): boolean | null {
  if (!limit || pair.L === null || pair.R === null) return null;
  const a = asymmetry(pair.L, pair.R);
  return (limit.kind === "percent" ? a.percent : a.absolute) > limit.value;
}
