import type { SupabaseClient } from "@supabase/supabase-js";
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
  if (upErr) throw new Error(`programs: ${upErr.message}`);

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
