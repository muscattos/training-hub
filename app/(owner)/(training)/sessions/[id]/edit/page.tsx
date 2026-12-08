import Link from "next/link";
import { notFound } from "next/navigation";
import { saveSession } from "@/app/(owner)/(training)/sessions/actions";
import { SessionEditor } from "@/components/sessions/session-editor";
import { loadPickerExercises, loadSession } from "@/lib/sessions/db";
import { createClient } from "@/lib/supabase/server";

export default async function EditSessionPage({ params }: PageProps<"/sessions/[id]/edit">) {
  const { id } = await params;
  const supabase = await createClient();
  const [session, exercises, { data: claims }] = await Promise.all([loadSession(supabase, id), loadPickerExercises(supabase), supabase.auth.getClaims()]);
  if (!session || session.owner_id !== claims?.claims?.sub) notFound();
  const { title, kind, description, duration_min, items, visibility } = session;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href={`/sessions/${session.id}`} className="text-muted-foreground text-sm">
        ← Zpět na jednotku
      </Link>
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Upravit jednotku</h1>
      <SessionEditor
        initial={{ title, kind, description, duration_min, items, visibility }}
        exercises={exercises}
        action={saveSession.bind(null, session.id)}
        submitLabel="Uložit změny"
      />
    </div>
  );
}
