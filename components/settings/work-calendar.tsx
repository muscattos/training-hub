"use client";

import { useActionState, useState, useTransition } from "react";
import {
  connectWorkCalendar,
  disconnectWorkCalendar,
  setWorkCalendarCoachAction,
  type WorkCalendarState,
} from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WorkCalendar } from "@/lib/work-calendar/db";

/** Google's help page: where the "secret address in iCal format" is. */
const HELP = "https://support.google.com/calendar/answer/37648#zippy=%2Cget-your-calendar-view-only";

function Result({ state }: { state: WorkCalendarState }) {
  if (!state) return null;
  return <p className={`text-sm ${state.ok ? "text-success" : "text-destructive"}`}>{state.message}</p>;
}

/** Connect the work calendar (Google Calendar secret iCal address): shifts show next to the plan. */
export function WorkCalendarConnect({ calendar, tableMissing }: { calendar: WorkCalendar | null; tableMissing: boolean }) {
  const [state, action, pending] = useActionState(connectWorkCalendar, null);
  const [other, setOther] = useState<WorkCalendarState>(null);
  const [busy, start] = useTransition();
  const [replacing, setReplacing] = useState(false);

  if (tableMissing) {
    return (
      <p className="text-warning text-sm">
        Nejdřív spusť v Supabase (SQL Editor) migraci <code>20261209000000_work_calendars.sql</code>. Pak sem vložíš adresu kalendáře.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {calendar && (
        <div className="flex flex-col gap-1 rounded-lg border p-3 text-sm">
          <div className="font-medium break-all">Propojeno: {calendar.hint ?? "Google kalendář"}</div>
          {!calendar.readable && <div className="text-destructive">Uloženou adresu nejde přečíst. Vlož ji prosím znovu.</div>}
          <label className="text-muted-foreground mt-1 flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4"
              defaultChecked={calendar.show_to_coach}
              disabled={busy}
              onChange={(e) => {
                const v = e.currentTarget.checked;
                start(async () => setOther(await setWorkCalendarCoachAction(v)));
              }}
            />
            Trenér vidí směny ve sdíleném kalendáři
          </label>
        </div>
      )}

      {(!calendar || replacing || !calendar.readable) && (
        <form action={action} className="flex flex-col gap-3">
          <ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
            <li>
              Na počítači otevři Google Kalendář → ozubené kolo → Nastavení → vlevo vyber pracovní kalendář (
              <a href={HELP} target="_blank" rel="noreferrer" className="text-primary underline">
                návod Googlu
              </a>
              ).
            </li>
            <li>V části „Integrace kalendáře“ zkopíruj „Tajnou adresu ve formátu iCal“ (končí na .ics).</li>
            <li>Vlož ji sem. Ověřím, že z ní jde kalendář načíst; uloží se zašifrovaně. Nikomu ji neposílej.</li>
          </ol>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="work-calendar-url">Tajná adresa ve formátu iCal</Label>
            <Input id="work-calendar-url" name="url" type="password" autoComplete="off" required placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="show_to_coach" className="size-4" defaultChecked={calendar?.show_to_coach ?? true} />
            Trenér vidí směny ve sdíleném kalendáři (čas a název)
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Ověřuji…" : "Propojit kalendář"}
            </Button>
            {replacing && (
              <Button type="button" variant="ghost" onClick={() => setReplacing(false)}>
                Zrušit
              </Button>
            )}
          </div>
        </form>
      )}
      <Result state={state} />

      {calendar?.readable && !replacing && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setReplacing(true)}>
            Vložit novou adresu
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => start(async () => setOther(await disconnectWorkCalendar()))}>
            Odpojit kalendář
          </Button>
        </div>
      )}
      <Result state={other} />
    </div>
  );
}
