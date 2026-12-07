import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, Copy, Pencil, Play } from "lucide-react";
import { duplicateSession } from "@/app/(owner)/(training)/sessions/actions";
import { runTemplateNow, scheduleSession } from "@/app/(owner)/(training)/sessions/run-actions";
import { DeleteSessionButton } from "@/components/sessions/delete-button";
import { SessionView } from "@/components/sessions/session-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pragueToday } from "@/lib/overview/queries";
import { loadSession } from "@/lib/sessions/db";
import { createClient } from "@/lib/supabase/server";

export default async function SessionPage({ params }: PageProps<"/sessions/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [session, { data: claims }] = await Promise.all([loadSession(supabase, id), supabase.auth.getClaims()]);
  if (!session) notFound();
  const own = session.owner_id === claims?.claims?.sub;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/sessions" className="text-muted-foreground text-sm">
        ← Jednotky
      </Link>
      <SessionView session={session} />
      {own && (
        <div className="bg-card flex flex-col gap-3 rounded-xl border p-3">
          <form action={runTemplateNow.bind(null, session.id)}>
            <Button type="submit" className="w-fit">
              <Play /> Odcvičit teď
            </Button>
          </form>
          <form action={scheduleSession.bind(null, session.id)} className="flex flex-wrap items-center gap-2">
            <Input type="date" name="date" required defaultValue={pragueToday()} className="w-auto" aria-label="Den v kalendáři" />
            <Button type="submit" variant="outline">
              <CalendarPlus /> Vložit do kalendáře
            </Button>
          </form>
          <p className="text-muted-foreground text-xs">Do kalendáře se vloží kopie, kterou pak můžeš upravit jen pro ten den. „Odcvičit teď“ ji vloží na dnešek, aby se spárovala s aktivitou z hodinek.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {own && (
          <Button asChild>
            <Link href={`/sessions/${session.id}/edit`}>
              <Pencil /> Upravit
            </Link>
          </Button>
        )}
        <form action={duplicateSession.bind(null, session.id)}>
          <Button type="submit" variant="outline">
            <Copy /> {own ? "Duplikovat" : "Kopírovat do mých"}
          </Button>
        </form>
        {own && <DeleteSessionButton id={session.id} />}
      </div>
      {own && <p className="text-muted-foreground text-xs">{session.visibility === "public" ? "Veřejná jednotka" : "Vidíš jen ty"}</p>}
    </div>
  );
}
