"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { SELECT_CLASS, TEXTAREA_CLASS } from "@/lib/design/fields";
import { deletePlannedWorkout, savePlannedWorkout, type PlanActionState } from "@/app/(owner)/(plan)/calendar/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACTIVITY_TYPES } from "@/lib/activities/activity-type";
import type { CalendarPlan } from "@/lib/calendar/events";
import { StructureView } from "./structure-view";


export type PlanDraft = { date: string; plan?: CalendarPlan };

function minutesText(s: number | null) {
  if (!s) return "";
  return String(Math.round(s / 60));
}
function kmText(m: number | null) {
  if (!m) return "";
  return String(Math.round(m / 100) / 10).replace(".", ",");
}

export function PlanDialog({
  draft,
  onClose,
  onSaved,
  onDeleted,
  saveAction = savePlannedWorkout,
  deleteAction = deletePlannedWorkout,
}: {
  draft: PlanDraft | null;
  onClose: () => void;
  onSaved: () => void;
  /** After a delete; defaults to onSaved. */
  onDeleted?: () => void;
  /** Server actions; default to the owner's. The coach's share link passes its own, bound to the token. */
  saveAction?: (prev: PlanActionState, form: FormData) => Promise<PlanActionState>;
  deleteAction?: (id: string) => Promise<PlanActionState>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, saving] = useActionState<PlanActionState, FormData>(saveAction, null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const plan = draft?.plan;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (draft && !d.open) d.showModal();
    if (!draft && d.open) d.close();
  }, [draft]);

  useEffect(() => {
    if (state?.ok) onSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Two taps to delete; remembered per opened draft, so reopening starts over.
  const [confirmFor, setConfirmFor] = useState<PlanDraft | null>(null);
  const confirmDelete = confirmFor !== null && confirmFor === draft;

  const remove = () => {
    if (!plan) return;
    if (!confirmDelete) return setConfirmFor(draft);
    startDelete(async () => {
      const r = await deleteAction(plan.id);
      if (r?.ok) (onDeleted ?? onSaved)();
      else setDeleteError(r?.errors.join(" ") ?? "Smazání selhalo.");
    });
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="plan-dialog-title"
      className="bg-background text-foreground m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border p-0 shadow-xl backdrop:bg-black/50"
    >
      {draft && (
        <form key={plan?.id ?? draft.date} action={action} className="flex flex-col gap-4 p-5">
          <h2 id="plan-dialog-title" className="font-display text-xl font-semibold">{plan ? "Plánování" : "Nový plánovaný trénink"}</h2>
          {plan && <input type="hidden" name="id" value={plan.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-date">Datum</Label>
              <Input id="plan-date" name="date" type="date" required defaultValue={plan?.date ?? draft.date} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-sport">Sport</Label>
              <select id="plan-sport" name="sport" required defaultValue={plan?.sport ?? "running"} className={`${SELECT_CLASS} w-full`}>
                {Object.entries(ACTIVITY_TYPES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-title">Název</Label>
            <Input id="plan-title" name="title" required maxLength={120} defaultValue={plan?.title ?? ""} placeholder="Intervaly 6×800 m" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-duration">Trvání (min)</Label>
              <Input id="plan-duration" name="duration" inputMode="decimal" defaultValue={minutesText(plan?.planned_duration_s ?? null)} placeholder="60" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-distance">Vzdálenost (km)</Label>
              <Input id="plan-distance" name="distance" inputMode="decimal" defaultValue={kmText(plan?.planned_distance_m ?? null)} placeholder="10" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-zone">Cílová zóna</Label>
              <Input id="plan-zone" name="target_zone" maxLength={40} defaultValue={plan?.target_zone ?? ""} placeholder="Z2" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-description">Popis</Label>
            <textarea
              id="plan-description"
              name="description"
              rows={3}
              maxLength={2000}
              defaultValue={plan?.description ?? ""}
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-structure">Struktura</Label>
            <Input
              id="plan-structure"
              name="structure"
              maxLength={500}
              defaultValue={plan?.structure?.text ?? ""}
              placeholder="WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'"
            />
            {plan?.structure?.steps && <StructureView steps={plan.structure.steps} />}
          </div>

          {state && !state.ok && <p className="text-destructive text-sm">{state.errors.join(" ")}</p>}
          {deleteError && <p className="text-destructive text-sm">{deleteError}</p>}

          <div className="flex flex-wrap justify-between gap-2">
            <div>
              {plan && (
                <Button type="button" variant="ghost" className="text-destructive" onClick={remove} disabled={deleting || saving}>
                  {deleting ? "Mažu…" : confirmDelete ? "Opravdu smazat?" : "Smazat"}
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Zrušit
              </Button>
              <Button type="submit" disabled={saving || deleting}>
                {saving ? "Ukládám…" : "Uložit"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
