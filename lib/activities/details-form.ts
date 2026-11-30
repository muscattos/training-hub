import { isActivityType, isTerrain, type ActivityType, type Terrain } from "./activity-type";

export type ActivityDetails = {
  activity_type: ActivityType | null;
  load_kg: number | null;
  body_mass_kg: number | null;
  terrain: Terrain | null;
  extra: Record<string, string>;
};

function decimalOrNull(v: FormDataEntryValue | null, min: number, max: number, label: string, errors: string[]) {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) {
    errors.push(`${label} musí být číslo ${min}–${max}.`);
    return null;
  }
  return Math.round(n * 10) / 10;
}

const MAX_EXTRA = 20;

/** Validate the "activity details" form (type, rucking load, free properties). */
export function parseActivityDetailsForm(form: FormData): { value?: ActivityDetails; errors: string[] } {
  const errors: string[] = [];
  const typeRaw = String(form.get("activity_type") ?? "");
  const activity_type = typeRaw === "" ? null : isActivityType(typeRaw) ? typeRaw : null;
  if (typeRaw !== "" && !activity_type) errors.push("Neznámý typ aktivity.");

  const terrainRaw = String(form.get("terrain") ?? "");
  const terrain = terrainRaw === "" ? null : isTerrain(terrainRaw) ? terrainRaw : null;
  if (terrainRaw !== "" && !terrain) errors.push("Neznámý terén.");

  const load_kg = decimalOrNull(form.get("load_kg"), 0, 150, "Zátěž", errors);
  const body_mass_kg = decimalOrNull(form.get("body_mass_kg"), 30, 250, "Tělesná váha", errors);

  const keys = form.getAll("extra_key").map((k) => String(k).trim());
  const values = form.getAll("extra_value").map((v) => String(v).trim());
  const extra: Record<string, string> = {};
  keys.forEach((k, i) => {
    if (k === "" && (values[i] ?? "") === "") return;
    if (k === "") {
      errors.push("Každá vlastnost potřebuje název.");
      return;
    }
    extra[k.slice(0, 50)] = (values[i] ?? "").slice(0, 200);
  });
  if (Object.keys(extra).length > MAX_EXTRA) errors.push(`Nejvýš ${MAX_EXTRA} vlastních vlastností.`);

  if (errors.length > 0) return { errors };
  return { errors, value: { activity_type, load_kg, body_mass_kg, terrain, extra } };
}
