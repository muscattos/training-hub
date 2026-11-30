import { zoneLowerBounds, type ZoneModel } from "@/lib/analytics/zones";

export type AthleteSettingsRow = {
  id: string;
  valid_from: string; // YYYY-MM-DD
  hr_max: number | null;
  hr_rest: number | null;
  lthr: number | null;
  threshold_pace_s_per_km: number | null;
  zone_model: ZoneModel;
  /** Snapshot of Z1..Z5 lower bounds in bpm, taken when the version was saved. */
  zones: { name: string; min: number }[];
};

export type SettingsInput = Omit<AthleteSettingsRow, "id">;

const MODELS: ZoneModel[] = ["hrmax", "hrr", "lthr"];

function intOrNull(v: FormDataEntryValue | null, min: number, max: number, label: string, errors: string[]) {
  const s = typeof v === "string" ? v.trim() : "";
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${label} musí být celé číslo ${min}–${max}.`);
    return null;
  }
  return n;
}

/** "4:35" → 275 seconds per km. */
export function parsePace(v: string): number | null {
  const m = v.trim().match(/^(\d{1,2}):([0-5]\d)$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Validate the settings form and snapshot the zones. Returns Czech error messages. */
export function parseSettingsForm(form: FormData): { value?: SettingsInput; errors: string[] } {
  const errors: string[] = [];
  const validFrom = String(form.get("valid_from") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validFrom)) errors.push("Vyplň datum, od kdy hodnoty platí.");

  const hrMax = intOrNull(form.get("hr_max"), 100, 250, "HRmax", errors);
  const hrRest = intOrNull(form.get("hr_rest"), 25, 120, "Klidový tep", errors);
  const lthr = intOrNull(form.get("lthr"), 80, 230, "LTHR", errors);

  const paceRaw = String(form.get("threshold_pace") ?? "").trim();
  const pace = paceRaw === "" ? null : parsePace(paceRaw);
  if (paceRaw !== "" && pace === null) errors.push("Prahové tempo zadej jako m:ss, např. 4:35.");

  const model = String(form.get("zone_model") ?? "") as ZoneModel;
  if (!MODELS.includes(model)) errors.push("Vyber model zón.");

  if (hrMax && hrRest && hrRest >= hrMax) errors.push("Klidový tep musí být nižší než HRmax.");

  let zones: { name: string; min: number }[] = [];
  if (errors.length === 0) {
    const bounds = zoneLowerBounds(model, { hrMax, hrRest, lthr });
    if (!bounds) {
      errors.push(
        model === "hrmax"
          ? "Model %HRmax potřebuje HRmax."
          : model === "hrr"
            ? "Model %HRR potřebuje HRmax i klidový tep."
            : "Model %LTHR potřebuje LTHR.",
      );
    } else {
      zones = bounds.map((min, i) => ({ name: `Z${i + 1}`, min }));
    }
  }

  if (errors.length > 0) return { errors };
  return {
    errors,
    value: {
      valid_from: validFrom,
      hr_max: hrMax,
      hr_rest: hrRest,
      lthr,
      threshold_pace_s_per_km: pace,
      zone_model: model,
      zones,
    },
  };
}

/** The settings version valid on a given day (versions sorted by valid_from ascending or not). */
export function settingsForDate(versions: AthleteSettingsRow[], day: string): AthleteSettingsRow | null {
  let best: AthleteSettingsRow | null = null;
  for (const v of versions) {
    if (v.valid_from <= day && (!best || v.valid_from > best.valid_from)) best = v;
  }
  return best;
}
