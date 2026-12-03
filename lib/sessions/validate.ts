import { VISIBILITY } from "@/lib/exercises/vocab";
import { SESSION_KINDS, type SessionInput, type SessionItem } from "./model";

export const SESSION_LIMITS = { title: 120, text: 2000, items: 60, short: 40, note: 300, sets: 20, rest: 900 } as const;

export type SessionValidation = { ok: true; value: SessionInput } | { ok: false; errors: Record<string, string> };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const opt = (v: unknown, max: number) => str(v).slice(0, max) || null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Number from a number or numeric text; empty or missing → null, garbage → NaN (caught as invalid). */
function int(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : NaN;
  const s = str(v);
  if (!s) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

/**
 * Cleans a session coming from the editor (JSON sent by the client) and returns Czech error messages
 * keyed by field ("items.3.sets" for line 4). Pure function, unit-tested, used by the server action.
 */
export function validateSession(raw: Record<string, unknown>): SessionValidation {
  const errors: Record<string, string> = {};
  const title = str(raw.title);
  if (!title) errors.title = "Vyplň název jednotky.";
  else if (title.length > SESSION_LIMITS.title) errors.title = `Název může mít nejvýš ${SESSION_LIMITS.title} znaků.`;

  const kind = str(raw.kind) || "strength";
  if (!(kind in SESSION_KINDS)) errors.kind = "Neznámý typ jednotky.";
  const visibility = str(raw.visibility) || "private";
  if (!(visibility in VISIBILITY)) errors.visibility = "Neznámá viditelnost.";

  const description = opt(raw.description, SESSION_LIMITS.text + 1);
  if (description && description.length > SESSION_LIMITS.text) errors.description = `Nejvýš ${SESSION_LIMITS.text} znaků.`;

  const duration = int(raw.duration_min);
  if (duration !== null && !(duration >= 1 && duration <= 600)) errors.duration_min = "Délka musí být 1 až 600 minut.";

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  if (rawItems.length > SESSION_LIMITS.items) errors.items = `Jednotka může mít nejvýš ${SESSION_LIMITS.items} cviků.`;

  const items: SessionItem[] = rawItems.slice(0, SESSION_LIMITS.items).map((r, i) => {
    const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
    const name = str(o.name).slice(0, SESSION_LIMITS.title);
    if (!name) errors[`items.${i}.name`] = "Chybí název cviku.";
    const sets = int(o.sets);
    if (sets === null || !(sets >= 1 && sets <= SESSION_LIMITS.sets)) errors[`items.${i}.sets`] = `Série 1 až ${SESSION_LIMITS.sets}.`;
    const reps = str(o.reps).slice(0, SESSION_LIMITS.short);
    if (!reps) errors[`items.${i}.reps`] = "Vyplň opakování (např. 8, 8-10, 30 s).";
    const rest = int(o.rest_s);
    if (rest !== null && !(rest >= 0 && rest <= SESSION_LIMITS.rest)) errors[`items.${i}.rest_s`] = "Pauza 0 až 900 s.";
    const id = str(o.exercise_id);
    return {
      exercise_id: UUID.test(id) ? id : null,
      name,
      superset: i > 0 && o.superset === true,
      sets: sets ?? 1,
      reps,
      load: opt(o.load, SESSION_LIMITS.short),
      rest_s: rest,
      tempo: opt(o.tempo, SESSION_LIMITS.short),
      note: opt(o.note, SESSION_LIMITS.note),
    };
  });

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      kind: kind as SessionInput["kind"],
      description,
      duration_min: duration,
      items,
      visibility: visibility as SessionInput["visibility"],
    },
  };
}
