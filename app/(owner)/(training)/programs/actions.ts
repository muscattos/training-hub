"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { isMissingTable, saveProgramVersion, setActiveVersion, syncProgramToCalendar } from "@/lib/programs/db";
import { parseProgramWorkbook } from "@/lib/programs/parse";
import { summarizeProgram, type ProgramSummary } from "@/lib/programs/summary";
import type { Issue } from "@/lib/programs/types";
import { createClient } from "@/lib/supabase/server";
import { isZip } from "@/lib/zip/unzip";

const MAX_BYTES = 4 * 1024 * 1024;

export type ProgramImportState =
  | null
  | { stage: "error"; message: string }
  | {
      stage: "preview";
      fileName: string;
      errors: Issue[];
      warnings: Issue[];
      summary: ProgramSummary | null;
      nextVersionNo: number | null;
    }
  | { stage: "done"; title: string; versionNo: number; calendar: number | null; calendarError: string | null };

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
  return createClient();
}

/** Step "preview" validates and summarises the workbook; step "commit" sends the same file again and saves it. */
export async function importProgram(_prev: ProgramImportState, form: FormData): Promise<ProgramImportState> {
  const supabase = await ownerClient();
  if (!supabase) return { stage: "error", message: "Jen pro majitele." };
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { stage: "error", message: "Vyber soubor .xlsx." };
  if (file.size > MAX_BYTES) return { stage: "error", message: "Soubor je větší než 4 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isZip(bytes)) return { stage: "error", message: "Soubor není .xlsx (Excel)." };

  const res = parseProgramWorkbook(bytes);
  if (form.get("step") !== "commit" || !res.data) {
    let nextVersionNo: number | null = null;
    if (res.data) {
      const { data, error } = await supabase
        .from("program_versions")
        .select("version_no")
        .eq("program_id", res.data.meta.program_id)
        .order("version_no", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error && isMissingTable(error.message))
        return { stage: "error", message: "Databáze ještě nemá tabulky programů. Spusť migraci 20261202000000_programs.sql." };
      nextVersionNo = (data?.version_no ?? 0) + 1;
    }
    return {
      stage: "preview",
      fileName: file.name,
      errors: res.errors,
      warnings: res.warnings,
      summary: res.data ? summarizeProgram(res.data) : null,
      nextVersionNo,
    };
  }

  try {
    const { versionId, versionNo } = await saveProgramVersion(supabase, res.data, file.name);
    let calendar: number | null = null;
    let calendarError: string | null = null;
    try {
      calendar = (await syncProgramToCalendar(supabase, res.data.meta.program_id, versionId)).inserted;
    } catch (e) {
      calendarError = (e as Error).message;
    }
    revalidatePath("/programs");
    revalidatePath("/calendar");
    return { stage: "done", title: res.data.meta.title, versionNo, calendar, calendarError };
  } catch (e) {
    const msg = (e as Error).message;
    return {
      stage: "error",
      message: isMissingTable(msg)
        ? "Databáze ještě nemá tabulky programů. Spusť migraci 20261202000000_programs.sql."
        : `Uložení selhalo: ${msg}`,
    };
  }
}

/** Make a version active and (re)write its sessions into the calendar. */
export async function activateVersion(form: FormData): Promise<void> {
  const supabase = await ownerClient();
  if (!supabase) return;
  const programId = String(form.get("programId") ?? "");
  const versionId = String(form.get("versionId") ?? "");
  await setActiveVersion(supabase, programId, versionId);
  await syncProgramToCalendar(supabase, programId, versionId);
  revalidatePath("/programs");
  revalidatePath("/calendar");
}
