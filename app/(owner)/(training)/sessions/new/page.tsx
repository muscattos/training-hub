import Link from "next/link";
import { saveSession } from "@/app/(owner)/(training)/sessions/actions";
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
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Nová jednotka</h1>
      <SessionEditor initial={EMPTY_SESSION} exercises={exercises} action={saveSession.bind(null, null)} submitLabel="Vytvořit jednotku" />
    </div>
  );
}
