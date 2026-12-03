"use server";

import { revalidatePath } from "next/cache";
import { getMember } from "@/lib/auth";
import { importUploadedFit, type ImportResult } from "@/lib/activities/import";

/** Called by the upload form once per file, after the browser uploaded it to Storage. */
export async function importFit(activityId: string, fileName: string): Promise<ImportResult> {
  const m = await getMember();
  if (!m) return { status: "error", fileName, message: "Nejsi přihlášený." };
  const result = await importUploadedFit(m.supabase, m.userId, activityId, fileName);
  if (result.status === "imported") {
    revalidatePath("/activities");
    revalidatePath("/");
    revalidatePath("/performance");
  }
  return result;
}
