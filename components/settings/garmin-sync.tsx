"use client";

import { useActionState } from "react";
import {
  backfillGarmin,
  backfillGarminHealth,
  syncGarminNow,
  testGarminConnectionAction,
  type GarminActionState,
} from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Result({ state }: { state: GarminActionState }) {
  if (!state) return null;
  return (
    <p className={`text-sm whitespace-pre-line ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
      {state.message}
    </p>
  );
}

export function GarminSync({ hasKey }: { hasKey: boolean }) {
  const [testState, testAction, testing] = useActionState(testGarminConnectionAction, null);
  const [syncState, syncAction, syncing] = useActionState(syncGarminNow, null);
  const [backfillState, backfillAction, backfilling] = useActionState(backfillGarmin, null);
  const [healthState, healthAction, fetchingHealth] = useActionState(backfillGarminHealth, null);
  const busy = testing || syncing || backfilling || fetchingHealth;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <form action={testAction}>
          <Button type="submit" variant="outline" disabled={!hasKey || busy}>
            {testing ? "Testuji…" : "Otestovat připojení"}
          </Button>
        </form>
        <form action={syncAction}>
          <Button type="submit" disabled={!hasKey || busy}>
            {syncing ? "Synchronizuji…" : "Synchronizovat teď"}
          </Button>
        </form>
      </div>
      <Result state={testState} />
      <Result state={syncState} />

      <form action={backfillAction} className="flex flex-col gap-2 border-t pt-4">
        <Label htmlFor="backfill-from">Stáhnout starší historii od</Label>
        <p className="text-muted-foreground text-xs">
          Automatická synchronizace sahá jen pár dní zpět. Tady dotáhneš starší tréninky, 10 na jedno kliknutí. Klikej, dokud
          nenapíše, že je historie kompletní. Už nahrané tréninky se nezdvojí.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input id="backfill-from" name="from" type="date" required min="2010-01-01" className="w-44" />
          <Button type="submit" variant="outline" disabled={!hasKey || busy}>
            {backfilling ? "Stahuji…" : "Stáhnout historii"}
          </Button>
        </div>
        <Result state={backfillState} />
      </form>

      <form action={healthAction} className="flex flex-col gap-2 border-t pt-4">
        <Label>Zdravotní data z hodinek</Label>
        <p className="text-muted-foreground text-xs">
          Spánek (délka, fáze, skóre), klidový tep, HRV, Body Battery, stres a váha. Synchronizace je bere každou hodinu za
          včerejšek a dnešek a předvyplní z nich check-in. Tady stáhneš posledních 28 dní najednou.
        </p>
        <div>
          <Button type="submit" variant="outline" disabled={!hasKey || busy}>
            {fetchingHealth ? "Stahuji…" : "Stáhnout 28 dní"}
          </Button>
        </div>
        <Result state={healthState} />
      </form>
    </div>
  );
}
