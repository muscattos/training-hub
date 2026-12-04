import type { SupabaseClient } from "@supabase/supabase-js";
import { pairPlans } from "@/lib/plan/pairing-db";
import { sportForKind } from "./summary";
import type { ProgramData } from "./types";

const CHUNK = 500;

export type ProgramVersionRow = {
  id: string;
  version_no: number;
  title: string;
  start_date: string;
  target_date: string | null;
  version_note: string | null;
  file_name: string | null;
  imported_at: string;
};

export type ProgramRow = {
  id: string;
  title: string;
  active_version_id: string | null;
  versions: ProgramVersionRow[];
};

/** True when the error says the programs migration has not been run yet. */
export function isMissingTable(message: string | undefined): boolean {
  return !!message && /does not exist|schema cache|Could not find the table/i.test(message);
}

/** All programs with their versions (newest first). `null` + error when the tables are missing. */
export async function loadPrograms(supabase: SupabaseClient): Promise<{ programs: ProgramRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from("programs")
    .select(
      "id, title, active_version_id, versions:program_versions!program_versions_program_id_fkey(id, version_no, title, start_date, target_date, version_note, file_name, imported_at)",
    )
    .order("title");
  if (error) return { programs: [], error: error.message };
  const programs = (data ?? []) as ProgramRow[];
  for (const p of programs) p.versions.sort((a, b) => b.version_no - a.version_no);
  return { programs, error: null };
}

async function insertChunked(supabase: SupabaseClient, table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

/**
 * Save a validated program as a new version and make it active.
 * If any insert fails, the half-written version is deleted again (its rows go with it by cascade).
 */
export async function saveProgramVersion(
  supabase: SupabaseClient,
  d: ProgramData,
  fileName: string | null,
): Promise<{ versionId: string; versionNo: number }> {
  const { meta } = d;
  const { error: upErr } = await supabase.from("programs").upsert({ id: meta.program_id, title: meta.title });
  if (upErr) {
    // program ids are global: another user's program with the same id is invisible but blocks the upsert (RLS)
    if (/row-level security/i.test(upErr.message)) {
      throw new Error(`Program s ID „${meta.program_id}“ už v aplikaci má jiný uživatel. Změň program_id v listu Meta a nahraj znovu.`);
    }
    throw new Error(`programs: ${upErr.message}`);
  }

  const { data: last } = await supabase
    .from("program_versions")
    .select("version_no")
    .eq("program_id", meta.program_id)
    .order("version_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const versionNo = (last?.version_no ?? 0) + 1;

  const { data: version, error: vErr } = await supabase
    .from("program_versions")
    .insert({
      program_id: meta.program_id,
      version_no: versionNo,
      schema_version: meta.schema_version,
      title: meta.title,
      start_date: meta.start_date,
      target_date: meta.target_date,
      version_note: meta.version_note,
      file_name: fileName,
    })
    .select("id")
    .single();
  if (vErr || !version) throw new Error(`program_versions: ${vErr?.message ?? "bez odpovědi"}`);
  const version_id = version.id as string;

  try {
    const v = <T extends object>(rows: T[]) => rows.map((r) => ({ version_id, ...r }));
    await insertChunked(supabase, "program_phases", v(d.phases));
    await insertChunked(supabase, "program_weeks", v(d.weeks));
    await insertChunked(supabase, "program_sessions", v(d.sessions));
    await insertChunked(supabase, "program_exercises", v(d.exercises));
    await insertChunked(supabase, "program_session_items", v(d.items.map(({ order, ...it }) => ({ item_order: order, ...it }))));
    await insertChunked(
      supabase,
      "program_exercise_alternatives",
      v(d.alternatives.map(({ when, ...a }) => ({ when_text: when, ...a }))),
    );
    await insertChunked(supabase, "program_tests", v(d.tests));
    await insertChunked(supabase, "program_gates", v(d.gates));
    await insertChunked(supabase, "program_sources", v(d.sources));
    const { error } = await supabase
      .from("programs")
      .update({ active_version_id: version_id, title: meta.title })
      .eq("id", meta.program_id);
    if (error) throw new Error(`programs: ${error.message}`);
  } catch (e) {
    await supabase.from("program_versions").delete().eq("id", version_id);
    throw e;
  }
  return { versionId: version_id, versionNo };
}

/** Switch the version the app shows. */
export async function setActiveVersion(supabase: SupabaseClient, programId: string, versionId: string) {
  const { data } = await supabase
    .from("program_versions")
    .select("id")
    .eq("id", versionId)
    .eq("program_id", programId)
    .maybeSingle();
  if (!data) throw new Error("Verze nepatří k programu.");
  const { error } = await supabase.from("programs").update({ active_version_id: versionId }).eq("id", programId);
  if (error) throw new Error(error.message);
}

/**
 * Put the sessions of `versionId` into planned_workouts (source "program").
 * Rows from older versions of the program are replaced, except those already paired with a recorded
 * activity: those stay, and their session is not added again.
 */
export async function syncProgramToCalendar(
  supabase: SupabaseClient,
  programId: string,
  versionId: string,
): Promise<{ inserted: number; kept: number }> {
  const { data: versions, error: vErr } = await supabase.from("program_versions").select("id").eq("program_id", programId);
  if (vErr) throw new Error(vErr.message);
  const versionIds = (versions ?? []).map((v) => v.id as string);

  const { data: existing, error: eErr } = await supabase
    .from("planned_workouts")
    .select("id, program_session_id")
    .eq("source", "program")
    .in("program_version_id", versionIds);
  if (eErr) throw new Error(eErr.message);
  const ids = (existing ?? []).map((r) => r.id as string);

  const paired = new Set<string>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data } = await supabase.from("activities").select("planned_workout_id").in("planned_workout_id", ids.slice(i, i + CHUNK));
    for (const a of data ?? []) paired.add(a.planned_workout_id as string);
  }
  const keptSessions = new Set((existing ?? []).filter((r) => paired.has(r.id)).map((r) => r.program_session_id as string));
  const toDelete = ids.filter((id) => !paired.has(id));
  for (let i = 0; i < toDelete.length; i += CHUNK) {
    const { error } = await supabase.from("planned_workouts").delete().in("id", toDelete.slice(i, i + CHUNK));
    if (error) throw new Error(error.message);
  }

  const { data: sessions, error: sErr } = await supabase
    .from("program_sessions")
    .select("session_id, date, kind, title, duration_min, notes")
    .eq("version_id", versionId);
  if (sErr) throw new Error(sErr.message);
  const rows = (sessions ?? [])
    .filter((s) => !keptSessions.has(s.session_id))
    .map((s) => ({
      date: s.date,
      sport: sportForKind(s.kind),
      title: s.title,
      description: s.notes,
      planned_duration_s: s.duration_min ? s.duration_min * 60 : null,
      source: "program",
      program_version_id: versionId,
      program_session_id: s.session_id,
    }));
  const newIds: string[] = [];
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { data, error } = await supabase.from("planned_workouts").insert(rows.slice(i, i + CHUNK)).select("id");
    if (error) throw new Error(error.message);
    newIds.push(...(data ?? []).map((r) => r.id as string));
  }
  await pairPlans(supabase, newIds);
  return { inserted: rows.length, kept: keptSessions.size };
}
