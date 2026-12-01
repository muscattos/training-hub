import { isIsoDay } from "@/lib/calendar/dates";
import { isRegionKey, TISSUES, type Tissue } from "./body";
import { SCALES, type Checkin, type Pain } from "./score";

const MAX_PAINS = 30;
const MAX_PAIN_NOTE = 300;
const MAX_NOTE = 1000;

function decimal(raw: FormDataEntryValue | null): number | null | "invalid" {
  const v = String(raw ?? "").trim().replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : "invalid";
}

/** Sleep as "7.5", "7,5" or "7:30" (h:mm). */
export function parseSleepHours(raw: string): number | null | "invalid" {
  const v = raw.trim();
  if (!v) return null;
  const hm = v.match(/^(\d{1,2}):([0-5]\d)$/);
  const n = hm ? Number(hm[1]) + Number(hm[2]) / 60 : Number(v.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 24) return "invalid";
  return Math.round(n * 100) / 100;
}

/** Validates the pains JSON from the body map; unknown regions or bad values are errors, not silently dropped. */
export function parsePains(raw: string): Pain[] | string {
  if (!raw.trim()) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return "Neplatná data mapy těla.";
  }
  if (!Array.isArray(data)) return "Neplatná data mapy těla.";
  if (data.length > MAX_PAINS) return `Nejvýš ${MAX_PAINS} bolestí.`;
  const seen = new Set<string>();
  const out: Pain[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") return "Neplatná data mapy těla.";
    const { region, tissue, intensity, note } = item as Record<string, unknown>;
    if (!isRegionKey(region)) return "Neznámá část těla.";
    if (seen.has(region)) continue;
    seen.add(region);
    if (!TISSUES.includes(tissue as Tissue)) return "Neznámý typ tkáně.";
    if (typeof intensity !== "number" || !Number.isInteger(intensity) || intensity < 1 || intensity > 10)
      return "Intenzita bolesti musí být 1–10.";
    const text = typeof note === "string" ? note.trim().slice(0, MAX_PAIN_NOTE) : "";
    out.push({ region, tissue: tissue as Tissue, intensity, ...(text ? { note: text } : {}) });
  }
  return out;
}

export type CheckinParse = { value: Checkin; errors: [] } | { value: null; errors: string[] };

export function parseCheckinForm(form: FormData): CheckinParse {
  const errors: string[] = [];
  const date = String(form.get("date") ?? "");
  if (!isIsoDay(date)) errors.push("Neplatné datum.");

  const scales = {} as Record<(typeof SCALES)[number]["key"], number>;
  for (const { key } of SCALES) {
    const n = Number(form.get(key));
    if (!Number.isInteger(n) || n < 1 || n > 5) errors.push("Všechny posuvníky musí mít hodnotu 1–5.");
    scales[key] = n;
  }

  const sleep = parseSleepHours(String(form.get("sleep_hours") ?? ""));
  if (sleep === "invalid") errors.push("Spánek zadej v hodinách, např. 7,5 nebo 7:30.");

  const rhr = decimal(form.get("resting_hr"));
  if (rhr === "invalid" || (rhr != null && (!Number.isInteger(rhr) || rhr < 25 || rhr > 200)))
    errors.push("Klidový tep musí být celé číslo 25–200.");

  const weight = decimal(form.get("weight_kg"));
  if (weight === "invalid" || (weight != null && (weight < 25 || weight > 300))) errors.push("Váha musí být 25–300 kg.");

  const pains = parsePains(String(form.get("pains") ?? ""));
  if (typeof pains === "string") errors.push(pains);

  const note = String(form.get("note") ?? "").trim();
  if (note.length > MAX_NOTE) errors.push(`Poznámka má nejvýš ${MAX_NOTE} znaků.`);

  if (errors.length) return { value: null, errors: [...new Set(errors)] };
  return {
    value: {
      date,
      ...scales,
      sleep_hours: sleep as number | null,
      resting_hr: rhr as number | null,
      weight_kg: weight == null ? null : Math.round((weight as number) * 10) / 10,
      pains: pains as Pain[],
      note: note || null,
    },
    errors: [],
  };
}
