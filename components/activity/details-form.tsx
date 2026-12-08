"use client";

import { useActionState, useState } from "react";
import { SELECT_CLASS } from "@/lib/design/fields";
import { saveActivityDetails, type DetailsState } from "@/app/(owner)/(performance)/activity/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACTIVITY_TYPES, TERRAINS } from "@/lib/activities/activity-type";
import type { ActivityDetails } from "@/lib/activities/details-form";

const selectClass = `${SELECT_CLASS} w-full`;

/** Owner form: activity type override, rucking load and free-form properties. */
export function ActivityDetailsForm({
  activityId,
  initial,
  watchSportLabel,
  suggestedBodyMass,
}: {
  activityId: string;
  initial: ActivityDetails;
  watchSportLabel: string;
  suggestedBodyMass: number | null;
}) {
  const [state, action, pending] = useActionState<DetailsState, FormData>(saveActivityDetails.bind(null, activityId), {
    ok: false,
    errors: [],
  });
  const [type, setType] = useState(initial.activity_type ?? "");
  const [extras, setExtras] = useState<[string, string][]>(
    Object.keys(initial.extra).length ? Object.entries(initial.extra) : [["", ""]],
  );
  const showRuck = type === "rucking" || initial.load_kg != null;

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="activity_type">Typ aktivity</Label>
          <select id="activity_type" name="activity_type" value={type} onChange={(e) => setType(e.target.value)} className={selectClass}>
            <option value="">Podle hodinek ({watchSportLabel})</option>
            {Object.entries(ACTIVITY_TYPES).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {showRuck && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="load_kg">Zátěž (kg)</Label>
              <Input id="load_kg" name="load_kg" inputMode="decimal" defaultValue={initial.load_kg ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="body_mass_kg">Tělesná váha (kg)</Label>
              <Input
                id="body_mass_kg"
                name="body_mass_kg"
                inputMode="decimal"
                defaultValue={initial.body_mass_kg ?? suggestedBodyMass ?? ""}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="terrain">Terén</Label>
              <select id="terrain" name="terrain" defaultValue={initial.terrain ?? ""} className={selectClass}>
                <option value="">Nevyplněno</option>
                {Object.entries(TERRAINS).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Další vlastnosti</Label>
        <p className="text-muted-foreground text-xs">Cokoli navíc, např. Batoh: GR1, Hole: ano, Boty: Salomon.</p>
        {extras.map(([k, v], i) => (
          <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2">
            <Input
              name="extra_key"
              placeholder="Název"
              value={k}
              onChange={(e) => setExtras(extras.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))}
            />
            <Input
              name="extra_value"
              placeholder="Hodnota"
              value={v}
              onChange={(e) => setExtras(extras.map((x, j) => (j === i ? [x[0], e.target.value] : x)))}
            />
            <Button type="button" variant="ghost" onClick={() => setExtras(extras.filter((_, j) => j !== i))} aria-label="Odebrat">
              ✕
            </Button>
          </div>
        ))}
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => setExtras([...extras, ["", ""]])}>
            + Přidat vlastnost
          </Button>
        </div>
      </div>

      {state.errors.length > 0 && (
        <ul className="text-destructive list-disc pl-5 text-sm">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {state.ok && <p className="text-sm text-success">Uloženo.</p>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Ukládám…" : "Uložit"}
        </Button>
      </div>
    </form>
  );
}
