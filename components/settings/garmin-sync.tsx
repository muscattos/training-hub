"use client";

import { useActionState } from "react";
import { syncGarminNow, testGarminConnectionAction, type GarminActionState } from "@/app/(owner)/settings/actions";
import { Button } from "@/components/ui/button";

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
  const busy = testing || syncing;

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
    </div>
  );
}
