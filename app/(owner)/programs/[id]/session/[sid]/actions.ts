"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { pragueToday } from "@/lib/overview/queries";
import { KNEE_STOP_SIGNALS, stopNote } from "@/lib/programs/workout";
import { createClient } from "@/lib/supabase/server";

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
  return createClient();
}

type Supabase = NonNullable<Awaited<ReturnType<typeof ownerClient>>>;

const num = (v: unknown, min: number, max: number): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** The workout log for this session, created on first use. */
async function ensureLog(supabase: Supabase, programId: string, versionId: string, sessionId: string, logId: string | null) {
  if (logId) return logId;
  const { data, error } = await supabase
    .from("workout_logs")
    .insert({
      program_id: programId,
      version_id: versionId,
      session_id: sessionId,
      date: pragueToday(),
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export type SetInput = {
  programId: string;
  versionId: string;
  sessionId: string;
  logId: string | null;
  itemOrder: number;
  setNo: number;
  exercisePlanned: string;
  exerciseActual: string;
  reps: number | string | null;
  loadKg: number | string | null;
  loadText: string | null;
  rir: number | string | null;
};

export type ActionResult = { ok: true; logId: string } | { ok: false; error: string };

/** Save (or overwrite) one done set. */
export async function logSet(input: SetInput): Promise<ActionResult> {
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, error: "Jen pro majitele." };
  try {
    const logId = await ensureLog(supabase, input.programId, input.versionId, input.sessionId, input.logId);
    const { error } = await supabase.from("set_logs").upsert(
      {
        workout_log_id: logId,
        item_order: input.itemOrder,
        set_no: input.setNo,
        exercise_id_planned: input.exercisePlanned,
        exercise_id_actual: input.exerciseActual,
        reps: num(input.reps, 0, 10000),
        load_kg: num(input.loadKg, -500, 1000),
        load_text: input.loadText?.trim().slice(0, 100) || null,
        rir: num(input.rir, 0, 10),
        done_at: new Date().toISOString(),
      },
      { onConflict: "workout_log_id,item_order,set_no" },
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true, logId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Untick a set. */
export async function unlogSet(logId: string, itemOrder: number, setNo: number): Promise<{ ok: boolean; error?: string }> {
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, error: "Jen pro majitele." };
  const { error } = await supabase
    .from("set_logs")
    .delete()
    .eq("workout_log_id", logId)
    .eq("item_order", itemOrder)
    .eq("set_no", setNo);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Finish the session normally, or stop it because of knee warning signals. */
export async function finishWorkout(input: {
  programId: string;
  versionId: string;
  sessionId: string;
  logId: string | null;
  note: string | null;
  stopSignals: string[];
}): Promise<ActionResult> {
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, error: "Jen pro majitele." };
  try {
    const logId = await ensureLog(supabase, input.programId, input.versionId, input.sessionId, input.logId);
    const signals = input.stopSignals.filter((s) => KNEE_STOP_SIGNALS.some((k) => k.id === s));
    const note = signals.length ? stopNote(signals, input.note) : input.note?.trim() || null;
    const { error } = await supabase
      .from("workout_logs")
      .update({ finished_at: new Date().toISOString(), note: note?.slice(0, 2000) ?? null })
      .eq("id", logId);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/programs");
    return { ok: true, logId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
