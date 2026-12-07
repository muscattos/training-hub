import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isIsoDay } from "@/lib/calendar/dates";
import { isUuid, parsePlanForm } from "./form";
import { pairPlans } from "./pairing-db";
import { mapImportRows, type ImportedPlan, type ImportPreview } from "./import";
import { parseCsv } from "@/lib/sheet/csv";
import { readXlsxRows } from "@/lib/sheet/xlsx";
import { isZip } from "@/lib/zip/unzip";

/**
 * Writing the plan (calendar), shared by the owner's calendar and the coach's share link with the
 * "can edit plan" right. The caller passes the client: the owner's RLS client, or the coach's
 * service-role client scoped to the athlete (lib/supabase/scoped.ts).
 *
 * `sources` limits which entries may be changed: the coach only touches runs and other entries from
 * the plan (manual / excel), never program sessions or the athlete's own strength sessions.
 */

export type PlanActionState = { ok: boolean; errors: string[] } | null;

export type ImportActionState =
  | null
  | { stage: "preview"; preview: ImportPreview; duplicates: number; fileName: string }
  | { stage: "done"; inserted: number; skipped: number }
  | { stage: "error"; message: string };

type Opts = { sources?: readonly string[] };

/** Nothing changed: either the entry is gone, or it is one the caller may not touch. */
const notChanged = (opts: Opts) =>
  opts.sources ? "Tenhle trénink se tady upravit nedá (jednotka z programu nebo vlastní jednotka)." : "Trénink se nenašel, obnov stránku.";

/** Update a plan row, limited to the allowed sources. Returns the number of rows changed or an error. */
async function updatePlan(db: SupabaseClient, id: string, row: Record<string, unknown>, opts: Opts) {
  let q = db.from("planned_workouts").update(row).eq("id", id);
  if (opts.sources) q = q.in("source", [...opts.sources]);
  const { data, error } = await q.select("id");
  return { changed: data?.length ?? 0, error };
}

/** A plan moved to another day: drop its old pairing and look for an activity on the new day. */
async function relinkMovedPlan(db: SupabaseClient, id: string) {
  await db.from("activities").update({ planned_workout_id: null }).eq("planned_workout_id", id);
  await pairPlans(db, [id]);
}

/** Create or update a planned workout from the plan dialog's form. */
export async function savePlanFromForm(db: SupabaseClient, form: FormData, opts: Opts = {}): Promise<PlanActionState> {
  const parsed = parsePlanForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  const { id, ...row } = parsed.value;
  if (id) {
    const { data: before } = await db.from("planned_workouts").select("date").eq("id", id).maybeSingle();
    const { changed, error } = await updatePlan(db, id, row, opts);
    if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
    if (!changed) return { ok: false, errors: [notChanged(opts)] };
    if (before && before.date !== row.date) await relinkMovedPlan(db, id);
  } else {
    const { data, error } = await db
      .from("planned_workouts")
      .insert({ ...row, source: "manual" })
      .select("id")
      .single();
    if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
    await pairPlans(db, [data.id]);
  }
  return { ok: true, errors: [] };
}

export async function deletePlan(db: SupabaseClient, id: string, opts: Opts = {}): Promise<PlanActionState> {
  if (!isUuid(id)) return { ok: false, errors: ["Neplatné ID."] };
  // activities.planned_workout_id is "on delete set null", so paired activities stay.
  let q = db.from("planned_workouts").delete().eq("id", id);
  if (opts.sources) q = q.in("source", [...opts.sources]);
  const { data, error } = await q.select("id");
  if (error) return { ok: false, errors: [`Smazání selhalo: ${error.message}`] };
  if (!data?.length) return { ok: false, errors: [notChanged(opts)] };
  return { ok: true, errors: [] };
}

/** Drag & drop: move a planned workout to another day. */
export async function movePlan(db: SupabaseClient, id: string, date: string, opts: Opts = {}): Promise<PlanActionState> {
  if (!isUuid(id) || !isIsoDay(date)) return { ok: false, errors: ["Neplatný požadavek."] };
  const { changed, error } = await updatePlan(db, id, { date }, opts);
  if (error) return { ok: false, errors: [`Přesun selhal: ${error.message}`] };
  if (!changed) return { ok: false, errors: [notChanged(opts)] };
  await relinkMovedPlan(db, id);
  return { ok: true, errors: [] };
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

async function readPlanFile(file: FormDataEntryValue | null): Promise<ImportPreview | string> {
  if (!(file instanceof File) || file.size === 0) return "Vyber soubor .xlsx nebo .csv.";
  if (file.size > MAX_IMPORT_BYTES) return "Soubor je větší než 2 MB.";
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const rows = isZip(bytes) ? readXlsxRows(bytes) : parseCsv(new TextDecoder().decode(bytes));
    return mapImportRows(rows);
  } catch (e) {
    return e instanceof Error ? e.message : "Soubor se nepodařilo přečíst.";
  }
}

const dedupKey = (p: { date: string; title: string }) => `${p.date}|${p.title.trim().toLowerCase()}`;

async function existingKeys(db: SupabaseClient, plans: ImportedPlan[]) {
  if (!plans.length) return new Set<string>();
  const dates = plans.map((p) => p.date).sort();
  const { data } = await db
    .from("planned_workouts")
    .select("date, title")
    .gte("date", dates[0])
    .lte("date", dates[dates.length - 1]);
  return new Set((data ?? []).map(dedupKey));
}

/**
 * Two steps with the same form: "preview" parses and shows what would be imported,
 * "commit" parses the same file again and inserts. Plans with the same date and title
 * as an existing one are skipped, so importing the same sheet twice is harmless.
 */
export async function importPlanFile(db: SupabaseClient, form: FormData): Promise<ImportActionState> {
  const file = form.get("file");
  const parsed = await readPlanFile(file);
  if (typeof parsed === "string") return { stage: "error", message: parsed };
  const existing = await existingKeys(db, parsed.plans);

  if (form.get("step") !== "commit") {
    const duplicates = parsed.plans.filter((p) => existing.has(dedupKey(p))).length;
    return { stage: "preview", preview: parsed, duplicates, fileName: (file as File).name };
  }

  const seen = new Set(existing);
  const rows = [];
  for (const plan of parsed.plans) {
    const k = dedupKey(plan);
    if (seen.has(k)) continue;
    seen.add(k);
    const { row, ...p } = plan;
    void row;
    rows.push({ ...p, source: "excel" as const });
  }
  if (rows.length) {
    const { data, error } = await db.from("planned_workouts").insert(rows).select("id");
    if (error) return { stage: "error", message: `Import selhal: ${error.message}` };
    await pairPlans(db, (data ?? []).map((r) => r.id));
  }
  return { stage: "done", inserted: rows.length, skipped: parsed.plans.length - rows.length };
}
