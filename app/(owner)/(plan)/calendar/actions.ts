"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { isIsoDay } from "@/lib/calendar/dates";
import { isUuid, parsePlanForm } from "@/lib/plan/form";
import { pairPlans } from "@/lib/plan/pairing-db";
import { mapImportRows, type ImportedPlan, type ImportPreview } from "@/lib/plan/import";
import { parseCsv } from "@/lib/sheet/csv";
import { readXlsxRows } from "@/lib/sheet/xlsx";
import { isZip } from "@/lib/zip/unzip";
import { createClient } from "@/lib/supabase/server";

export type PlanActionState = { ok: boolean; errors: string[] } | null;

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
  return createClient();
}

/** Create or update a planned workout. */
export async function savePlannedWorkout(_prev: PlanActionState, form: FormData): Promise<PlanActionState> {
  const parsed = parsePlanForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };

  const { id, ...row } = parsed.value;
  if (id) {
    const { data: before } = await supabase.from("planned_workouts").select("date").eq("id", id).maybeSingle();
    const { error } = await supabase.from("planned_workouts").update(row).eq("id", id);
    if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
    if (before && before.date !== row.date) await relinkMovedPlan(supabase, id);
  } else {
    const { data, error } = await supabase
      .from("planned_workouts")
      .insert({ ...row, source: "manual" })
      .select("id")
      .single();
    if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
    await pairPlans(supabase, [data.id]);
  }
  revalidatePath("/calendar");
  return { ok: true, errors: [] };
}

export async function deletePlannedWorkout(id: string): Promise<PlanActionState> {
  if (!isUuid(id)) return { ok: false, errors: ["Neplatné ID."] };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  // activities.planned_workout_id is "on delete set null", so paired activities stay.
  const { error } = await supabase.from("planned_workouts").delete().eq("id", id);
  if (error) return { ok: false, errors: [`Smazání selhalo: ${error.message}`] };
  revalidatePath("/calendar");
  return { ok: true, errors: [] };
}

/** Drag & drop: move a planned workout to another day. */
export async function movePlannedWorkout(id: string, date: string): Promise<PlanActionState> {
  if (!isUuid(id) || !isIsoDay(date)) return { ok: false, errors: ["Neplatný požadavek."] };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  const { error } = await supabase.from("planned_workouts").update({ date }).eq("id", id);
  if (error) return { ok: false, errors: [`Přesun selhal: ${error.message}`] };
  await relinkMovedPlan(supabase, id);
  return { ok: true, errors: [] };
}

/** A plan moved to another day: drop its old pairing and look for an activity on the new day. */
async function relinkMovedPlan(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  await supabase.from("activities").update({ planned_workout_id: null }).eq("planned_workout_id", id);
  await pairPlans(supabase, [id]);
}

export type ImportActionState =
  | null
  | { stage: "preview"; preview: ImportPreview; duplicates: number; fileName: string }
  | { stage: "done"; inserted: number; skipped: number }
  | { stage: "error"; message: string };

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

async function existingKeys(supabase: Awaited<ReturnType<typeof createClient>>, plans: ImportedPlan[]) {
  if (!plans.length) return new Set<string>();
  const dates = plans.map((p) => p.date).sort();
  const { data } = await supabase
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
export async function importPlan(_prev: ImportActionState, form: FormData): Promise<ImportActionState> {
  const supabase = await ownerClient();
  if (!supabase) return { stage: "error", message: "Jen pro majitele." };
  const file = form.get("file");
  const parsed = await readPlanFile(file);
  if (typeof parsed === "string") return { stage: "error", message: parsed };
  const existing = await existingKeys(supabase, parsed.plans);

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
    const { data, error } = await supabase.from("planned_workouts").insert(rows).select("id");
    if (error) return { stage: "error", message: `Import selhal: ${error.message}` };
    await pairPlans(supabase, (data ?? []).map((r) => r.id));
  }
  revalidatePath("/calendar");
  return { stage: "done", inserted: rows.length, skipped: parsed.plans.length - rows.length };
}
