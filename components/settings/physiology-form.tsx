"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SaveSettingsState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { zoneLowerBounds, type ZoneModel } from "@/lib/analytics/zones";

type Defaults = {
  hrMax: number | null;
  hrRest: number | null;
  lthr: number | null;
  pace: string;
  model: ZoneModel;
};

const MODEL_LABEL: Record<ZoneModel, string> = {
  hrmax: "% HRmax",
  hrr: "% HRR (Karvonen)",
  lthr: "% LTHR (Friel)",
};

const today = () => new Date().toISOString().slice(0, 10);
const num = (s: string) => (s.trim() === "" ? null : Number(s));

export function PhysiologyForm({ defaults }: { defaults: Defaults }) {
  const [state, action, pending] = useActionState<SaveSettingsState, FormData>(saveSettings, { ok: false, errors: [] });
  const [hrMax, setHrMax] = useState(defaults.hrMax?.toString() ?? "");
  const [hrRest, setHrRest] = useState(defaults.hrRest?.toString() ?? "");
  const [lthr, setLthr] = useState(defaults.lthr?.toString() ?? "");
  const [model, setModel] = useState<ZoneModel>(defaults.model);

  const preview = zoneLowerBounds(model, { hrMax: num(hrMax), hrRest: num(hrRest), lthr: num(lthr) });
  const top = num(hrMax);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="valid_from">Platí od</Label>
          <Input id="valid_from" name="valid_from" type="date" defaultValue={today()} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr_max">HRmax (bpm)</Label>
          <Input id="hr_max" name="hr_max" inputMode="numeric" value={hrMax} onChange={(e) => setHrMax(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hr_rest">Klidový tep (bpm)</Label>
          <Input id="hr_rest" name="hr_rest" inputMode="numeric" value={hrRest} onChange={(e) => setHrRest(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lthr">LTHR, tep na prahu (bpm)</Label>
          <Input id="lthr" name="lthr" inputMode="numeric" value={lthr} onChange={(e) => setLthr(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="threshold_pace">Prahové tempo (min/km)</Label>
          <Input id="threshold_pace" name="threshold_pace" placeholder="4:35" defaultValue={defaults.pace} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="zone_model">Model zón</Label>
          <select
            id="zone_model"
            name="zone_model"
            value={model}
            onChange={(e) => setModel(e.target.value as ZoneModel)}
            className="border-input h-9 rounded-md border bg-transparent px-3 text-sm"
          >
            {(Object.keys(MODEL_LABEL) as ZoneModel[]).map((m) => (
              <option key={m} value={m}>
                {MODEL_LABEL[m]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="text-sm">
        <div className="text-muted-foreground mb-1 text-xs">Náhled zón</div>
        {preview ? (
          <div className="flex flex-wrap gap-2 tabular-nums">
            {preview.map((min, i) => {
              const max = i < 4 ? preview[i + 1] - 1 : top;
              return (
                <span key={i} className="rounded-md border px-2 py-1">
                  Z{i + 1}: {min === 0 ? `< ${preview[1]}` : max ? `${min}–${max}` : `≥ ${min}`}
                </span>
              );
            })}
          </div>
        ) : (
          <span className="text-muted-foreground">Doplň hodnoty, které vybraný model potřebuje.</span>
        )}
      </div>

      {state.errors.length > 0 && (
        <ul className="text-destructive list-disc pl-5 text-sm">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {state.ok && <p className="text-sm text-green-600">Uloženo. Tréninky od tohoto data se vyhodnocují s novými zónami.</p>}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Ukládám…" : "Uložit"}
        </Button>
      </div>
    </form>
  );
}
