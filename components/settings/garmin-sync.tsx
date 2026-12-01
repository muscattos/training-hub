"use client";

import { useActionState } from "react";
import {
  backfillGarmin,
  probeGarminHealth,
  syncGarminNow,
  testGarminConnectionAction,
  type GarminActionState,
} from "@/app/(owner)/settings/actions";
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
  const [healthState, healthAction, probing] = useActionState(probeGarminHealth, null);
  const busy = testing || syncing || backfilling || probing;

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
        <Label>Zdravotní data z hodinek (spánek, klidový tep, HRV, Body Battery, váha)</Label>
        <p className="text-muted-foreground text-xs">
          První krok k automatickému vyplnění check-inu: načte dnešní data z Garminu a ukáže, jaká pole posílá. Nic se
          neukládá.
        </p>
        <div>
          <Button type="submit" variant="outline" disabled={!hasKey || busy}>
            {probing ? "Načítám…" : "Načíst zdravotní data"}
          </Button>
        </div>
        <Result state={healthState} />
        {healthState?.results?.map((r) => (
          <details key={r.key} className="rounded-lg border px-3 py-2 text-xs">
            <summary className="cursor-pointer">
              {r.label} <span className="text-muted-foreground">· {r.status === 200 ? "OK" : `HTTP ${r.status}`}</span>
            </summary>
            <pre className="text-muted-foreground mt-2 max-h-80 overflow-auto whitespace-pre">{r.shape.join("\n")}</pre>
          </details>
        ))}
      </form>
    </div>
  );
}
