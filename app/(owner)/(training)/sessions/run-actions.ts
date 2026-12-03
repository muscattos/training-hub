"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isIsoDay } from "@/lib/calendar/dates";
import { pragueToday } from "@/lib/overview/queries";
import { pairPlans } from "@/lib/plan/pairing-db";
import { loadSession } from "@/lib/sessions/db";
import type { SessionItem } from "@/lib/sessions/model";
import { loadPlannedSession } from "@/lib/sessions/run-db";
import { validateSession } from "@/lib/sessions/validate";
import { createClient } from "@/lib/supabase/server";
import type { SessionFormState } from "./actions";

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ? supabase : null;
}
type Supabase = NonNullable<Awaited<ReturnType<typeof client>>>;

/** Garmin sport the calendar uses for pairing (strength sessions pair with "Posilovna"). */
const sportFor = (kind: string) => (["strength", "power", "mixed"].includes(kind) ? "strength" : "other");

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

/** Put a copy of a session template into the calendar on a given day. */
export async function scheduleSession(templateId: string, form: FormData) {
  const supabase = await client();
  if (!supabase) redirect("/login");
  const date = String(form.get("date") ?? "");
  if (!isIsoDay(date)) redirect(`/sessions/${templateId}`);
  const t = await loadSession(supabase, templateId);
  if (!t) redirect("/sessions");
  const { data, error } = await supabase
    .from("planned_workouts")
    .insert({
      date,
      sport: sportFor(t.kind),
      title: t.title,
      description: t.description,
      planned_duration_s: t.duration_min ? t.duration_min * 60 : null,
      source: "template",
      session_template_id: t.id,
      session_items: t.items,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await pairPlans(supabase, [data.id]);
  revalidatePath("/calendar");
  redirect(`/sessions/planned/${data.id}`);
}

/** Edit the calendar copy of a session (only that day changes, the template stays as it was). */
export async function savePlannedSession(plannedId: string, raw: object): Promise<SessionFormState> {
  const supabase = await client();
  if (!supabase) return { errors: {}, message: "Nejsi přihlášený." };
  const v = validateSession(raw as Record<string, unknown>);
  if (!v.ok) return { errors: v.errors, message: "Oprav zvýrazněná pole." };
  const { error } = await supabase
    .from("planned_workouts")
    .update({
      title: v.value.title,
      description: v.value.description,
      planned_duration_s: v.value.duration_min ? v.value.duration_min * 60 : null,
      sport: sportFor(v.value.kind),
      session_items: v.value.items,
    })
    .eq("id", plannedId)
    .not("session_items", "is", null);
  if (error) return { errors: {}, message: `Uložení selhalo: ${error.message}` };
  revalidatePath("/calendar");
  redirect(`/sessions/planned/${plannedId}`);
}

// ---------------------------------------------------------------------------
// Workout mode
// ---------------------------------------------------------------------------

export type RunTarget = { templateId: string | null; plannedId: string | null };
export type RunResult = { ok: true; logId: string } | { ok: false; error: string };

const num = (v: unknown, min: number, max: number): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** The plan this run follows: a copy of the template or of the calendar entry, read on the server (not trusted from the client). */
async function planOf(supabase: Supabase, t: RunTarget): Promise<{ title: string; items: SessionItem[]; date: string; templateId: string | null } | null> {
  if (t.plannedId) {
    const p = await loadPlannedSession(supabase, t.plannedId);
    return p ? { title: p.title, items: p.session_items, date: p.date, templateId: p.session_template_id } : null;
  }
  if (t.templateId) {
    const s = await loadSession(supabase, t.templateId);
    return s ? { title: s.title, items: s.items, date: pragueToday(), templateId: s.id } : null;
  }
  return null;
}

/** The workout log, created on the first ticked set. It stores what was planned next to what was done. */
async function ensureLog(supabase: Supabase, t: RunTarget, logId: string | null): Promise<string> {
  if (logId) return logId;
  const plan = await planOf(supabase, t);
  if (!plan) throw new Error("Jednotka nenalezena.");
  const { data, error } = await supabase
    .from("workout_logs")
    .insert({
      date: t.plannedId ? plan.date : pragueToday(),
      started_at: new Date().toISOString(),
      title: plan.title,
      items: plan.items,
      session_template_id: plan.templateId,
      planned_workout_id: t.plannedId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function logRunSet(input: RunTarget & {
  logId: string | null;
  itemOrder: number;
  setNo: number;
  exerciseKey: string;
  reps: string | number | null;
  loadKg: string | number | null;
  loadText: string | null;
}): Promise<RunResult> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Nejsi přihlášený." };
  try {
    const logId = await ensureLog(supabase, input, input.logId);
    const key = String(input.exerciseKey).slice(0, 160);
    const { error } = await supabase.from("set_logs").upsert(
      {
        workout_log_id: logId,
        item_order: input.itemOrder,
        set_no: input.setNo,
        exercise_id_planned: key,
        exercise_id_actual: key,
        reps: num(input.reps, 0, 10000),
        load_kg: num(input.loadKg, -500, 1000),
        load_text: input.loadText?.trim().slice(0, 100) || null,
        done_at: new Date().toISOString(),
      },
      { onConflict: "workout_log_id,item_order,set_no" },
    );
    return error ? { ok: false, error: error.message } : { ok: true, logId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function unlogRunSet(logId: string, itemOrder: number, setNo: number): Promise<{ ok: boolean; error?: string }> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Nejsi přihlášený." };
  const { error } = await supabase.from("set_logs").delete().eq("workout_log_id", logId).eq("item_order", itemOrder).eq("set_no", setNo);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Finish the run; a calendar entry is marked as done. */
export async function finishRun(input: RunTarget & { logId: string | null; note: string | null }): Promise<RunResult> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "Nejsi přihlášený." };
  try {
    const logId = await ensureLog(supabase, input, input.logId);
    const { error } = await supabase
      .from("workout_logs")
      .update({ finished_at: new Date().toISOString(), note: input.note?.trim().slice(0, 2000) || null })
      .eq("id", logId);
    if (error) return { ok: false, error: error.message };
    if (input.plannedId) await supabase.from("planned_workouts").update({ status: "done" }).eq("id", input.plannedId);
    revalidatePath("/calendar");
    return { ok: true, logId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
