import Link from "next/link";
import { notFound } from "next/navigation";
import { savePlannedSession } from "@/app/(owner)/(training)/sessions/run-actions";
import { SessionEditor } from "@/components/sessions/session-editor";
import { loadPickerExercises } from "@/lib/sessions/db";
import { loadPlannedSession } from "@/lib/sessions/run-db";
import { createClient } from "@/lib/supabase/server";

/** Edit one day's copy of a session; the template stays unchanged. */
export default async function EditPlannedPage({ params }: PageProps<"/sessions/planned/[pid]/edit">) {
  const { pid } = await params;
  const supabase = await createClient();
  const [p, exercises] = await Promise.all([loadPlannedSession(supabase, pid), loadPickerExercises(supabase)]);
  if (!p) notFound();
  const dateText = new Date(`${p.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href={`/calendar/${p.id}`} className="text-muted-foreground text-sm">
        ← Zpět
      </Link>
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Upravit jednotku na tento den</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">{dateText} · změna se týká jen tohoto dne, uložená jednotka zůstane beze změny.</p>
      </div>
      <SessionEditor
        initial={{ title: p.title, kind: "strength", description: p.description, duration_min: null, items: p.session_items, visibility: "private" }}
        exercises={exercises}
        action={savePlannedSession.bind(null, p.id)}
        submitLabel="Uložit pro tento den"
        showVisibility={false}
      />
    </div>
  );
}
