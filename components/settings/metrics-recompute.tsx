"use client";

import { useActionState } from "react";
import { recomputeMetricsAction, type RecomputeState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";

export function MetricsRecompute({ missing }: { missing: number }) {
  const [state, action, pending] = useActionState<RecomputeState, FormData>(recomputeMetricsAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        {missing > 0 ? `${missing} tréninků zatím nemá spočítanou zátěž.` : "Všechny tréninky mají spočítanou zátěž."} Nové
        tréninky se počítají samy. Po změně tepových zón nebo fyziologie přepočítej vše.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="mode" value="missing" variant="outline" disabled={pending || missing === 0}>
          Dopočítat chybějící
        </Button>
        <Button type="submit" name="mode" value="all" variant="outline" disabled={pending}>
          {pending ? "Počítám…" : "Přepočítat vše"}
        </Button>
      </div>
      {state && <p className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</p>}
    </form>
  );
}
