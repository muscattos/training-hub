import type { ActivityType } from "@/lib/activities/activity-type";
import { isIsoDay } from "@/lib/calendar/dates";
import { parseKm, parseMinutes } from "./form";
import { parseStructure, structureTotals, type WorkoutStructure } from "./structure";

/** Columns of the Excel/CSV template (sheet "Plan"). */
export const TEMPLATE_HEADER = [
  "Datum",
  "Sport",
  "Název",
  "Popis",
  "Trvání (min)",
  "Vzdálenost (km)",
  "Cílová zóna",
  "Struktura",
  "Poznámka",
] as const;

export const TEMPLATE_EXAMPLE = [
  "2026-12-07",
  "Běh",
  "Intervaly",
  "6×800 m, pauza 2 min klus",
  60,
  10,
  "Z4",
  "WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'",
  "",
] as const;

export type ImportedPlan = {
  date: string;
  sport: ActivityType;
  title: string;
  description: string | null;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  target_zone: string | null;
  structure: WorkoutStructure | null;
};

export type ImportRowError = { row: number; message: string };
export type ImportPreview = { plans: (ImportedPlan & { row: number })[]; errors: ImportRowError[] };

type Raw = string | number | null | undefined;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

const HEADER_KEYS: Record<string, keyof ImportedPlan | "note"> = {
  datum: "date",
  date: "date",
  sport: "sport",
  nazev: "title",
  title: "title",
  popis: "description",
  description: "description",
  trvani: "planned_duration_s",
  "trvani min": "planned_duration_s",
  vzdalenost: "planned_distance_m",
  "cilova zona": "target_zone",
  zona: "target_zone",
  struktura: "structure",
  poznamka: "note",
};

/** Czech (and English) sport names → plan sport keys. */
const SPORT_ALIASES: Record<string, ActivityType> = {
  beh: "running",
  run: "running",
  running: "running",
  "trailovy beh": "trail_running",
  trail: "trail_running",
  rucking: "rucking",
  ruck: "rucking",
  pochod: "rucking",
  turistika: "hiking",
  hiking: "hiking",
  chuze: "walking",
  walking: "walking",
  karate: "karate",
  posilovna: "strength",
  sila: "strength",
  silovy: "strength",
  "silovy trenink": "strength",
  strength: "strength",
  gym: "strength",
  kolo: "cycling",
  cyklistika: "cycling",
  cycling: "cycling",
  mtb: "mtb",
  jine: "other",
  other: "other",
  mobilita: "other",
  regenerace: "other",
};

export function sportFromText(v: string): ActivityType | null {
  return SPORT_ALIASES[norm(v)] ?? null;
}

const str = (v: Raw) => (v === null || v === undefined ? "" : String(v).trim());

/** Accepts YYYY-MM-DD, D.M.YYYY, D. M. YYYY and Excel serial days. */
export function parseDay(v: Raw): string | null {
  if (typeof v === "number" && v > 20000 && v < 80000) {
    return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const s = str(v);
  if (isIsoDay(s as unknown)) return s;
  const cz = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
  if (cz) {
    const iso = `${cz[3]}-${cz[2].padStart(2, "0")}-${cz[1].padStart(2, "0")}`;
    return isIsoDay(iso) ? iso : null;
  }
  const isoWithTime = s.match(/^(\d{4}-\d{2}-\d{2})[T ]/);
  if (isoWithTime && isIsoDay(isoWithTime[1])) return isoWithTime[1];
  return null;
}

/** Turn sheet rows (first row = header) into validated plans plus per-row errors. Row numbers are 1-based like Excel. */
export function mapImportRows(rows: Raw[][]): ImportPreview {
  const errors: ImportRowError[] = [];
  const plans: ImportPreview["plans"] = [];
  if (rows.length === 0) return { plans, errors: [{ row: 1, message: "Soubor je prázdný." }] };

  const header = rows[0].map((h) => HEADER_KEYS[norm(str(h))]);
  const col = (key: string) => header.indexOf(key as never);
  if (col("date") < 0 || col("title") < 0) {
    return { plans, errors: [{ row: 1, message: "Chybí sloupce Datum a Název. Použij šablonu." }] };
  }
  const get = (r: Raw[], key: string) => (col(key) >= 0 ? r[col(key)] : null);

  rows.slice(1).forEach((r, i) => {
    const row = i + 2;
    const problems: string[] = [];
    const date = parseDay(get(r, "date"));
    if (!date) problems.push(`neplatné datum „${str(get(r, "date"))}“`);
    const title = str(get(r, "title")).slice(0, 120);
    if (!title) problems.push("chybí název");
    const sportText = str(get(r, "sport"));
    const sport = sportText ? sportFromText(sportText) : "running";
    if (!sport) problems.push(`neznámý sport „${sportText}“`);

    const durRaw = get(r, "planned_duration_s");
    const duration = typeof durRaw === "number" ? Math.round(durRaw * 60) : parseMinutes(str(durRaw));
    if (duration === "invalid") problems.push("trvání není číslo v minutách");
    const distRaw = get(r, "planned_distance_m");
    const distance = typeof distRaw === "number" ? Math.round(distRaw * 1000) : parseKm(str(distRaw));
    if (distance === "invalid") problems.push("vzdálenost není číslo v km");

    if (problems.length) {
      errors.push({ row, message: problems.join(", ") });
      return;
    }

    const structure = parseStructure(str(get(r, "structure")));
    const totals = structure?.steps ? structureTotals(structure.steps) : null;
    const note = str(get(r, "note"));
    const description = [str(get(r, "description")), note].filter(Boolean).join("\n\n").slice(0, 2000) || null;

    plans.push({
      row,
      date: date!,
      sport: sport!,
      title,
      description,
      planned_duration_s: (duration as number | null) ?? (totals?.duration_s || null),
      planned_distance_m: (distance as number | null) ?? (totals?.distance_m || null),
      target_zone: str(get(r, "target_zone")).slice(0, 40) || null,
      structure,
    });
  });
  return { plans, errors };
}
