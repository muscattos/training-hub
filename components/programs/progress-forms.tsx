"use client";

import { useActionState } from "react";
import { addGateStatus, addTestResult } from "@/app/(owner)/(training)/programs/[id]/progress/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TestResultForm({
  programId,
  testId,
  unit,
  today,
  sides = false,
}: {
  programId: string;
  testId: string;
  unit: string | null;
  today: string;
  /** Test measured on both sides: one field for the left and one for the right (P = pravá). */
  sides?: boolean;
}) {
  const u = unit ? ` (${unit})` : "";
  const [state, action, pending] = useActionState(addTestResult, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="program_id" value={programId} />
      <input type="hidden" name="test_id" value={testId} />
      {sides && <input type="hidden" name="sides" value="1" />}
      <div className={`grid gap-2 ${sides ? "grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"}`}>
        <label className="flex flex-col gap-1 text-xs">
          Datum
          <Input type="date" name="date" defaultValue={today} required />
        </label>
        {sides ? (
          <>
            <label className="flex flex-col gap-1 text-xs">
              Levá{u}
              <Input name="value_l" inputMode="decimal" placeholder="L" />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Pravá{u}
              <Input name="value_r" inputMode="decimal" placeholder="P" />
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1 text-xs">
            Výsledek{u}
            <Input name="value" inputMode="decimal" placeholder={unit === "pass/fail" ? "pass / fail" : "např. 34"} required />
          </label>
        )}
      </div>
      <Input name="note" placeholder="Poznámka (nepovinné)" maxLength={1000} />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Ukládám…" : "Zapsat výsledek"}
        </Button>
        {state?.error && <span className="text-destructive text-sm">{state.error}</span>}
        {state?.ok && !pending && <span className="text-muted-foreground text-sm">Uloženo.</span>}
      </div>
    </form>
  );
}

export function GateForm({ programId, gateId, today }: { programId: string; gateId: string; today: string }) {
  const [state, action, pending] = useActionState(addGateStatus, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="program_id" value={programId} />
      <input type="hidden" name="gate_id" value={gateId} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs">
          Splněno dne
          <Input type="date" name="date" defaultValue={today} required />
        </label>
        <Input name="note" placeholder="Kdo ověřil, poznámka" maxLength={1000} className="min-w-0 flex-1 basis-40" />
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Ukládám…" : "Zaznamenat"}
        </Button>
      </div>
      {state?.error && <span className="text-destructive text-sm">{state.error}</span>}
    </form>
  );
}
