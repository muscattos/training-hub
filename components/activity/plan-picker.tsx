"use client";

import { useActionState } from "react";
import { setActivityPlan, type PairState } from "@/app/(owner)/(performance)/activity/[id]/actions";
import { Button } from "@/components/ui/button";

export type PlanOption = { id: string; label: string };

export function PlanPicker({ activityId, current, options }: { activityId: string; current: string | null; options: PlanOption[] }) {
  const [state, action, pending] = useActionState<PairState, FormData>(setActivityPlan.bind(null, activityId), null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <label htmlFor="plan_id" className="text-muted-foreground text-sm">
        Spárovat s plánem:
      </label>
      <select
        id="plan_id"
        name="plan_id"
        defaultValue={current ?? ""}
        className="border-input h-9 max-w-full rounded-md border bg-transparent px-3 text-sm"
      >
        <option value="">Bez plánu</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Ukládám…" : "Uložit"}
      </Button>
      {state && <span className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</span>}
    </form>
  );
}
