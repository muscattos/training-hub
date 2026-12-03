"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { importUploadedFit, type ImportResult } from "@/lib/activities/import";

/** Called by the upload form once per file, after the browser uploaded it to Storage. */
export async function importFit(activityId: string, fileName: string): Promise<ImportResult> {
  const supabase = await createClient();
  const result = await importUploadedFit(supabase, activityId, fileName);
  if (result.status === "imported") {
    revalidatePath("/activities");
    revalidatePath("/");
    revalidatePath("/performance");
  }
  return result;
}
