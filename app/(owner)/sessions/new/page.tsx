import Link from "next/link";
import { SessionEditor } from "@/components/sessions/session-editor";
import { loadPickerExercises } from "@/lib/sessions/db";
import { EMPTY_SESSION } from "@/lib/sessions/model";
import { createClient } from "@/lib/supabase/server";

export default async function NewSessionPage() {
  const exercises = await loadPickerExercises(await createClient());
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/sessions" className="text-muted-foreground text-sm">
        ← Jednotky
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Nová jednotka</h1>
      <SessionEditor id={null} initial={EMPTY_SESSION} exercises={exercises} />
    </div>
  );
}
