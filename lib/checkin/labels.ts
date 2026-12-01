import type { ScaleKey } from "./score";

/** Czech texts of the questionnaire. Index 0 = answer 1. */
export const SCALE_TEXT: Record<ScaleKey, { label: string; answers: [string, string, string, string, string] }> = {
  sleep_quality: { label: "Spánek", answers: ["Mizerný", "Špatný", "Průměrný", "Dobrý", "Výborný"] },
  fatigue: { label: "Únava", answers: ["Svěží", "Lehká", "Normální", "Unavený", "Vyčerpaný"] },
  soreness: { label: "Svalová bolest", answers: ["Žádná", "Lehká", "Střední", "Silná", "Velmi silná"] },
  stress: { label: "Stres", answers: ["Žádný", "Malý", "Střední", "Vysoký", "Velmi vysoký"] },
  mood: { label: "Nálada", answers: ["Mizerná", "Horší", "Normální", "Dobrá", "Skvělá"] },
  motivation: { label: "Motivace", answers: ["Žádná", "Nízká", "Normální", "Vysoká", "Na maximum"] },
};

/** Red → amber → green for a 0–1 "how good" value (same hues as the readiness traffic light). */
export function goodnessColor(g: number): string {
  const t = Math.min(1, Math.max(0, g));
  // oklch keeps the middle of the ramp bright instead of muddy
  const hue = 25 + t * 120;
  const chroma = 0.17 + 0.02 * Math.sin(t * Math.PI);
  return `oklch(0.72 ${chroma.toFixed(3)} ${hue.toFixed(0)})`;
}

/** 1–10 pain intensity words, shown next to the number. */
export function painWord(i: number): string {
  if (i <= 2) return "mírná";
  if (i <= 4) return "střední";
  if (i <= 6) return "výrazná";
  if (i <= 8) return "silná";
  return "krutá";
}
