"use server";

import { revalidatePath } from "next/cache";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: number } | null;

async function memberClient() {
  if (!(await getMember())) return null;
  return createClient();
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: FormDataEntryValue | null, max: number) => {
  const s = String(v ?? "").trim();
  return s ? s.slice(0, max) : null;
};
const done = (programId: string): FormState => {
  revalidatePath(`/programs/${programId}/progress`);
  return { ok: Date.now() };
};

type ResultRow = { program_id: string; test_id: string; date: string; note: string | null; value: number | null; value_text: string | null; side?: "L" | "R" };

const parseValue = (raw: string): Pick<ResultRow, "value" | "value_text"> => {
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? { value: n, value_text: null } : { value: null, value_text: raw };
};

/**
 * Saves one test result. A number goes to `value`, anything else (pass/fail…) to `value_text`.
 * Tests measured on both sides send `value_l` and `value_r` instead of `value`: one row per side.
 */
export async function addTestResult(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await memberClient();
  if (!supabase) return { error: "Nejsi přihlášený jako vlastník." };
  const programId = String(form.get("program_id") ?? "");
  const testId = String(form.get("test_id") ?? "");
  const date = String(form.get("date") ?? "");
  if (!programId || !testId) return { error: "Chybí test." };
  if (!DATE.test(date)) return { error: "Zadej datum." };
  const note = text(form.get("note"), 1000);
  const base = { program_id: programId, test_id: testId, date, note };

  let rows: ResultRow[];
  if (form.get("sides") === "1") {
    const l = text(form.get("value_l"), 100);
    const r = text(form.get("value_r"), 100);
    if (!l && !r) return { error: "Zadej výsledek aspoň pro jednu stranu." };
    rows = [
      ...(l ? [{ ...base, ...parseValue(l), side: "L" as const }] : []),
      ...(r ? [{ ...base, ...parseValue(r), side: "R" as const }] : []),
    ];
  } else {
    const raw = text(form.get("value"), 100);
    if (!raw) return { error: "Zadej výsledek." };
    rows = [{ ...base, ...parseValue(raw) }];
  }
  const { error } = await supabase.from("test_results").insert(rows);
  if (error) {
    if (/side/.test(error.message)) return { error: "V databázi chybí sloupec pro strany. Spusť migraci 20261204020000_test_result_sides.sql." };
    return { error: error.message };
  }
  return done(programId);
}

export async function deleteTestResult(form: FormData) {
  const supabase = await memberClient();
  if (!supabase) return;
  const programId = String(form.get("program_id") ?? "");
  await supabase.from("test_results").delete().eq("id", String(form.get("id") ?? "")).eq("program_id", programId);
  revalidatePath(`/programs/${programId}/progress`);
}

/** Records that a gate was reached on a day (G1–G3; G0 always holds). */
export async function addGateStatus(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await memberClient();
  if (!supabase) return { error: "Nejsi přihlášený jako vlastník." };
  const programId = String(form.get("program_id") ?? "");
  const gateId = String(form.get("gate_id") ?? "");
  const date = String(form.get("date") ?? "");
  if (!/^G[1-3]$/.test(gateId)) return { error: "Neznámá brána." };
  if (!DATE.test(date)) return { error: "Zadej datum." };
  const { error } = await supabase
    .from("gate_status")
    .insert({ program_id: programId, gate_id: gateId, achieved_on: date, note: text(form.get("note"), 1000) });
  if (error) return { error: error.message };
  return done(programId);
}

export async function deleteGateStatus(form: FormData) {
  const supabase = await memberClient();
  if (!supabase) return;
  const programId = String(form.get("program_id") ?? "");
  await supabase.from("gate_status").delete().eq("id", String(form.get("id") ?? "")).eq("program_id", programId);
  revalidatePath(`/programs/${programId}/progress`);
}
