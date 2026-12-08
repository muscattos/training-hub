import Link from "next/link";
import { ProgramImport } from "@/components/programs/program-import";
import { UpcomingSessions } from "@/components/programs/upcoming-sessions";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays } from "@/lib/calendar/dates";
import { pragueToday } from "@/lib/overview/queries";
import { isMissingTable, loadPrograms } from "@/lib/programs/db";
import { loadSessionsBetween } from "@/lib/programs/session-db";
import { createClient } from "@/lib/supabase/server";
import { activateVersion } from "./actions";

const when = (iso: string) =>
  new Date(iso).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" });

export default async function ProgramsPage() {
  const supabase = await createClient();
  const today = pragueToday();
  // One parallel fetch of the next 60 days instead of up to three queries in a row
  const [{ programs, error }, later] = await Promise.all([
    loadPrograms(supabase),
    loadSessionsBetween(supabase, today, addDays(today, 60)).catch(() => []),
  ]);
  const weekEnd = addDays(today, 6);
  let upcoming = error ? [] : later.filter((s) => s.date <= weekEnd);
  // Nothing this week (e.g. before the program starts): show the next few days that have sessions.
  const nextOnly = !error && upcoming.length === 0;
  if (nextOnly) {
    const days = [...new Set(later.map((s) => s.date))].slice(0, 3);
    upcoming = later.filter((s) => days.includes(s.date));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Programy</h1>
        <p className="text-muted-foreground text-sm">Silové a mobilní programy importované z Excelu.</p>
      </div>

      {error && (
        <Card>
          <CardContent className="text-sm">
            {isMissingTable(error)
              ? "Databáze ještě nemá tabulky programů. Spusť migraci supabase/migrations/20261202000000_programs.sql v Supabase → SQL Editor."
              : `Programy se nepodařilo načíst: ${error}`}
          </CardContent>
        </Card>
      )}

      {upcoming.length > 0 && (
        <Card id="dnes">
          <CardHeader>
            <CardTitle>{nextOnly ? "Nejbližší jednotky" : "Tento týden"}</CardTitle>
            <CardDescription>Klepni na jednotku a otevře se tréninkový režim.</CardDescription>
          </CardHeader>
          <CardContent>
            <UpcomingSessions sessions={upcoming} today={today} />
          </CardContent>
        </Card>
      )}

      {programs.map((p) => (
        <Card key={p.id}>
          <CardHeader>
            <CardTitle>
              <Link href={`/programs/${encodeURIComponent(p.id)}`} className="hover:text-primary underline-offset-4 hover:underline">
                {p.title}
              </Link>
            </CardTitle>
            <CardDescription>
              {p.versions.length} {p.versions.length < 5 ? "verze" : "verzí"} ·{" "}
              <Link href={`/programs/${encodeURIComponent(p.id)}`} className="text-primary">
                Dokument / PDF
              </Link>{" "}
              ·{" "}
              <Link href={`/programs/${encodeURIComponent(p.id)}/progress`} className="text-primary">
                Progrese a testy
              </Link>{" "}
              ·{" "}
              <Link href="/exercises/program" className="text-primary">
                Cviky programu
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y text-sm">
              {p.versions.map((v) => {
                const active = v.id === p.active_version_id;
                return (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <span className="font-medium">Verze {v.version_no}</span>
                      {active && (
                        <span className="bg-primary/15 text-primary ml-2 rounded-sm px-2 py-0.5 text-xs">aktivní</span>
                      )}
                      <div className="text-muted-foreground text-xs break-words">
                        {when(v.imported_at)}
                        {v.file_name ? ` · ${v.file_name}` : ""}
                      </div>
                    </div>
                    <form action={activateVersion}>
                      <input type="hidden" name="programId" value={p.id} />
                      <input type="hidden" name="versionId" value={v.id} />
                      <SubmitButton size="sm" variant="outline" pendingText="Přenáším do kalendáře…">
                        {active ? "Znovu přenést do kalendáře" : "Nastavit jako aktivní"}
                      </SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ))}

      {/* Once a program exists, importing is rare: keep it folded so the page shows the training first. */}
      <details className="group bg-card rounded-lg border" open={programs.length === 0}>
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium select-none">
          <span className="text-muted-foreground mr-1 inline-block transition-transform group-open:rotate-90">›</span> Import programu z Excelu
          (nová verze)
        </summary>
        <div className="border-t p-4">
          <ProgramImport />
        </div>
      </details>
    </div>
  );
}
