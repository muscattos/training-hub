"use server";

import { revalidatePath } from "next/cache";
import { deletePlan, importPlanFile, movePlan, savePlanFromForm, type ImportActionState, type PlanActionState } from "@/lib/plan/mutations";
import { COACH_PLAN_SOURCES } from "@/lib/share/plan-edit";
import { planEditorFor } from "@/lib/share/resolve";

/**
 * Plan edits from a share link with the "can edit plan" right. The token is bound on the page
 * (action.bind(null, token)); every call checks the link again on the server. Only runs from the
 * plan (manual / excel) can be changed; program and own strength sessions stay the athlete's.
 */

const NO_RIGHT = "Tenhle odkaz nemá právo upravovat plán (nebo byl zrušen).";
const opts = { sources: COACH_PLAN_SOURCES };

function refresh(token: string) {
  revalidatePath(`/s/${token}/calendar`);
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function coachSavePlan(token: string, _prev: PlanActionState, form: FormData): Promise<PlanActionState> {
  const editor = await planEditorFor(token);
  if (!editor) return { ok: false, errors: [NO_RIGHT] };
  const r = await savePlanFromForm(editor.db, form, opts);
  if (r?.ok) refresh(token);
  return r;
}

export async function coachDeletePlan(token: string, id: string): Promise<PlanActionState> {
  const editor = await planEditorFor(token);
  if (!editor) return { ok: false, errors: [NO_RIGHT] };
  const r = await deletePlan(editor.db, id, opts);
  if (r?.ok) refresh(token);
  return r;
}

export async function coachMovePlan(token: string, id: string, date: string): Promise<PlanActionState> {
  const editor = await planEditorFor(token);
  if (!editor) return { ok: false, errors: [NO_RIGHT] };
  const r = await movePlan(editor.db, id, date, opts);
  if (r?.ok) refresh(token);
  return r;
}

export async function coachImportPlan(token: string, _prev: ImportActionState, form: FormData): Promise<ImportActionState> {
  const editor = await planEditorFor(token);
  if (!editor) return { stage: "error", message: NO_RIGHT };
  const r = await importPlanFile(editor.db, form);
  if (r?.stage === "done") refresh(token);
  return r;
}
