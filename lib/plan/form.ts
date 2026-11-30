import { isActivityType, type ActivityType } from "@/lib/activities/activity-type";
import { isIsoDay } from "@/lib/calendar/dates";
import { parseStructure, type WorkoutStructure } from "./structure";

export type PlannedWorkoutInput = {
  date: string;
  sport: ActivityType;
  title: string;
  description: string | null;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  target_zone: string | null;
  structure: WorkoutStructure | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

function text(form: FormData, key: string, max: number): string | null {
  const v = String(form.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

/** Accepts "45", "45,5" or "1:30" (h:mm) minutes. */
export function parseMinutes(raw: string): number | null | "invalid" {
  const v = raw.trim().replace(",", ".");
  if (!v) return null;
  const hm = v.match(/^(\d+):([0-5]\d)$/);
  if (hm) return Number(hm[1]) * 3600 + Number(hm[2]) * 60;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 24 * 60) return "invalid";
  return Math.round(n * 60);
}

export function parseKm(raw: string): number | null | "invalid" {
  const v = raw.trim().replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1000) return "invalid";
  return Math.round(n * 1000);
}

/** Validate the plan form (Czech error messages). */
export function parsePlanForm(form: FormData): { value?: PlannedWorkoutInput & { id?: string }; errors: string[] } {
  const errors: string[] = [];
  const id = String(form.get("id") ?? "");
  const date = String(form.get("date") ?? "");
  const sport = String(form.get("sport") ?? "");
  const title = text(form, "title", 120);
  const duration = parseMinutes(String(form.get("duration") ?? ""));
  const distance = parseKm(String(form.get("distance") ?? ""));

  if (id && !isUuid(id)) errors.push("Neplatné ID.");
  if (!isIsoDay(date)) errors.push("Zadej platné datum.");
  if (!isActivityType(sport)) errors.push("Vyber sport.");
  if (!title) errors.push("Vyplň název.");
  if (duration === "invalid") errors.push("Trvání zadej v minutách (např. 45 nebo 1:30).");
  if (distance === "invalid") errors.push("Vzdálenost zadej v km.");
  if (errors.length) return { errors };

  return {
    errors,
    value: {
      ...(id ? { id } : {}),
      date,
      sport: sport as ActivityType,
      title: title!,
      description: text(form, "description", 2000),
      planned_duration_s: duration as number | null,
      planned_distance_m: distance as number | null,
      target_zone: text(form, "target_zone", 40),
      structure: parseStructure(text(form, "structure", 500)),
    },
  };
}
