import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, Copy, Play } from "lucide-react";
import { copyProgramSession, runProgramSessionNow, scheduleProgramSession } from "@/app/(owner)/(training)/sessions/run-actions";
import { SessionView } from "@/components/sessions/session-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pragueToday } from "@/lib/overview/queries";
import { loadProgramSessionCopy } from "@/lib/sessions/program-db";
import { createClient } from "@/lib/supabase/server";

/** A program session offered as a reusable session: do it now, put it into the calendar, or copy it to edit. */
export default async function ProgramSessionAsSessionPage({ params }: PageProps<"/sessions/program/[pid]/[sid]">) {
  const { pid, sid } = await params;
  const programId = decodeURIComponent(pid);
  const sessionId = decodeURIComponent(sid);
  const p = await loadProgramSessionCopy(await createClient(), programId, sessionId);
  if (!p) notFound();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/sessions" className="text-muted-foreground text-sm">
        ← Jednotky
      </Link>
      <p className="text-primary text-sm font-medium">Z plánu {p.programTitle}</p>
      <SessionView
        session={{ id: p.sessionId, owner_id: "", forked_from: null, created_at: "", updated_at: "", visibility: "private", ...p }}
      />
      <div className="bg-card flex flex-col gap-3 rounded-xl border p-3">
        <form action={runProgramSessionNow.bind(null, p.programId, p.sessionId)}>
          <Button type="submit" className="w-fit">
            <Play /> Odcvičit teď
          </Button>
        </form>
        <form action={scheduleProgramSession.bind(null, p.programId, p.sessionId)} className="flex flex-wrap items-center gap-2">
          <Input type="date" name="date" required defaultValue={pragueToday()} className="w-auto" aria-label="Den v kalendáři" />
          <Button type="submit" variant="outline">
            <CalendarPlus /> Vložit do kalendáře
          </Button>
        </form>
        <p className="text-muted-foreground text-xs">
          Vloží se kopie mimo rozpis programu, takže program a jeho průběh zůstanou, jak jsou. Brány a výměny cviků má jen režim programu.
        </p>
      </div>
      <form action={copyProgramSession.bind(null, p.programId, p.sessionId)}>
        <Button type="submit" variant="outline">
          <Copy /> Uložit do mých jednotek a upravit
        </Button>
      </form>
    </div>
  );
}
