import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Pencil, Play } from "lucide-react";
import { SessionView } from "@/components/sessions/session-view";
import { Button } from "@/components/ui/button";
import { loadPlannedSession } from "@/lib/sessions/run-db";
import { createClient } from "@/lib/supabase/server";

/** A session in the calendar: its own copy of the exercises, edit for this day, run. */
export default async function PlannedSessionPage({ params }: PageProps<"/sessions/planned/[pid]">) {
  const { pid } = await params;
  const p = await loadPlannedSession(await createClient(), pid);
  if (!p) notFound();
  const dateText = new Date(`${p.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href={`/calendar?date=${p.date}`} className="text-muted-foreground flex items-center gap-1 text-sm">
        <CalendarDays className="size-4" /> Kalendář
      </Link>
      <p className="text-primary text-sm font-medium first-letter:uppercase">
        {dateText}
        {p.status === "done" && " · odcvičeno"}
      </p>
      <SessionView
        session={{ id: p.id, owner_id: "", forked_from: null, created_at: "", updated_at: "", title: p.title, kind: "strength", description: p.description, duration_min: null, items: p.session_items, visibility: "private" }}
        hideKind
      />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/sessions/planned/${p.id}/run`}>
            <Play /> Odcvičit
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/sessions/planned/${p.id}/edit`}>
            <Pencil /> Upravit pro tento den
          </Link>
        </Button>
      </div>
      {p.session_template_id && (
        <p className="text-muted-foreground text-xs">
          Kopie jednotky z{" "}
          <Link href={`/sessions/${p.session_template_id}`} className="underline">
            tvých jednotek
          </Link>
          . Úpravy tady se týkají jen tohoto dne. Přesunout nebo smazat ji můžeš v kalendáři.
        </p>
      )}
    </div>
  );
}
