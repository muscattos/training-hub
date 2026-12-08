import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { loadMySessions } from "@/lib/sessions/db";
import { loadProgramSessionGroups } from "@/lib/sessions/program-db";
import { pragueToday } from "@/lib/overview/queries";
import { SESSION_KINDS, sessionStats } from "@/lib/sessions/model";
import { label } from "@/lib/exercises/vocab";
import { sessionKindFor } from "@/lib/sessions/from-program";
import { createClient } from "@/lib/supabase/server";

const dateFmt = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric", timeZone: "Europe/Prague" });

export default async function SessionsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? "";
  const [{ sessions, error }, programGroups] = await Promise.all([loadMySessions(supabase, userId), loadProgramSessionGroups(supabase, pragueToday())]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold">Tréninkové jednotky</h1>
          <p className="text-muted-foreground text-sm">Tvoje jednotky a jednotky z tréninkového plánu. Otevři, odcvič nebo vlož do kalendáře.</p>
        </div>
        {!error && (
          <Button asChild>
            <Link href="/sessions/new">
              <Plus /> Nová jednotka
            </Link>
          </Button>
        )}
      </div>

      {error === "missing_table" ? (
        <Card>
          <CardContent className="flex flex-col gap-2 text-sm">
            <p className="font-medium">Jednotky ještě nejsou v databázi.</p>
            <p className="text-muted-foreground">
              V Supabase → SQL Editor spusť <code>sql/20261203010000_session_templates.sql</code> z projektových souborů.
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="text-destructive text-sm">Načtení selhalo: {error}</CardContent>
        </Card>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 text-sm">
            <p>Zatím tu nemáš žádnou jednotku. Začni třeba silovým tréninkem: přidej cviky z knihovny, nastav série, opakování a pauzy.</p>
            <Button asChild variant="outline">
              <Link href="/sessions/new">
                <Plus /> Vytvořit první jednotku
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {sessions.map((s) => {
            const st = sessionStats(s.items);
            return (
              <li key={s.id}>
                <Link href={`/sessions/${s.id}`} className="bg-card hover:border-primary/50 flex h-full flex-col gap-1 rounded-lg border p-3 transition-colors">
                  <span className="font-medium break-words">{s.title}</span>
                  <span className="text-muted-foreground text-xs">
                    {label(SESSION_KINDS, s.kind)} · {st.exercises} cviků · {st.sets} sérií · ~{s.duration_min ?? st.estMin} min · upraveno{" "}
                    {dateFmt.format(new Date(s.updated_at))}
                  </span>
                  {s.items.length > 0 && (
                    <span className="text-muted-foreground line-clamp-1 text-xs">{s.items.map((i) => i.name).join(", ")}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {programGroups
        .filter((g) => g.sessions.length > 0)
        .map((g) => (
          <section key={g.programId} className="flex flex-col gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold">Z tréninkového plánu</h2>
              <p className="text-muted-foreground text-sm">
                {g.programTitle}: každá jednotka jen jednou, i když se v plánu opakuje. Hodnoty jsou z nejbližšího týdne.
              </p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {g.sessions.map((s) => (
                <li key={s.session_id}>
                  <Link
                    href={`/sessions/program/${encodeURIComponent(g.programId)}/${encodeURIComponent(s.session_id)}`}
                    className="bg-card hover:border-primary/50 flex h-full flex-col gap-1 rounded-lg border p-3 transition-colors"
                  >
                    <span className="font-medium break-words">{s.title}</span>
                    <span className="text-muted-foreground text-xs">
                      {label(SESSION_KINDS, sessionKindFor(s.kind))}
                      {s.duration_min ? ` · ${s.duration_min} min` : ""} · v plánu {s.count}×
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
