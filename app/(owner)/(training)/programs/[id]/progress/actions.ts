"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: number } | null;

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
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

/** Saves one test result. A number goes to `value`, anything else (pass/fail…) to `value_text`. */
export async function addTestResult(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await ownerClient();
  if (!supabase) return { error: "Nejsi přihlášený jako vlastník." };
  const programId = String(form.get("program_id") ?? "");
  const testId = String(form.get("test_id") ?? "");
  const date = String(form.get("date") ?? "");
  const raw = text(form.get("value"), 100);
  if (!programId || !testId) return { error: "Chybí test." };
  if (!DATE.test(date)) return { error: "Zadej datum." };
  if (!raw) return { error: "Zadej výsledek." };
  const n = Number(raw.replace(",", "."));
  const { error } = await supabase.from("test_results").insert({
    program_id: programId,
    test_id: testId,
    date,
    value: Number.isFinite(n) ? n : null,
    value_text: Number.isFinite(n) ? null : raw,
    note: text(form.get("note"), 1000),
  });
  if (error) return { error: error.message };
  return done(programId);
}

export async function deleteTestResult(form: FormData) {
  const supabase = await ownerClient();
  if (!supabase) return;
  const programId = String(form.get("program_id") ?? "");
  await supabase.from("test_results").delete().eq("id", String(form.get("id") ?? "")).eq("program_id", programId);
  revalidatePath(`/programs/${programId}/progress`);
}

/** Records that a gate was reached on a day (G1–G3; G0 always holds). */
export async function addGateStatus(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await ownerClient();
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
  const supabase = await ownerClient();
  if (!supabase) return;
  const programId = String(form.get("program_id") ?? "");
  await supabase.from("gate_status").delete().eq("id", String(form.get("id") ?? "")).eq("program_id", programId);
  revalidatePath(`/programs/${programId}/progress`);
}
