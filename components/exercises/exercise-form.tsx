"use client";

import { useState, useTransition } from "react";
import { saveExercise, type ExerciseFormState } from "@/app/(owner)/(training)/exercises/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ExerciseInput } from "@/lib/exercises/types";
import { LIMITS } from "@/lib/exercises/validate";
import { EQUIPMENT, LEVELS, MUSCLES, PATTERNS } from "@/lib/exercises/vocab";
import { cn } from "@/lib/utils";

const selectCls = "border-input bg-background h-9 w-full rounded-md border px-2 text-sm";
const areaCls = "border-input bg-background w-full rounded-md border px-3 py-2 text-sm leading-relaxed";

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-muted-foreground text-xs">{hint}</p>}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}

/** Toggle chips backed by real checkboxes, so FormData gets every checked value. */
function ChipPicker({ name, options, initial, error, label }: { name: string; options: Record<string, string>; initial: string[]; error?: string; label: string }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(options).map(([value, text]) => (
          <label key={value} className="cursor-pointer">
            <input type="checkbox" name={name} value={value} defaultChecked={initial.includes(value)} className="peer sr-only" />
            <span
              className={cn(
                "inline-block rounded-full border px-2.5 py-1 text-xs transition-colors",
                "peer-checked:bg-primary/15 peer-checked:text-primary peer-checked:border-primary/40 peer-focus-visible:ring-ring/50 peer-focus-visible:ring-2",
              )}
            >
              {text}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="text-destructive text-xs">{error}</p>}
    </fieldset>
  );
}

/**
 * Create / edit form. Submitted manually (not via <form action>), because React 19 resets a form
 * after an action and the user would lose everything typed when validation fails.
 */
export function ExerciseForm({ id, initial }: { id: string | null; initial: ExerciseInput }) {
  const [state, setState] = useState<ExerciseFormState>(null);
  const [pending, start] = useTransition();
  const err = state?.errors ?? {};

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => setState(await saveExercise(id, state, form)));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Název" error={err.name}>
          <Input id="name" name="name" required maxLength={LIMITS.name} defaultValue={initial.name} placeholder="např. Bulharský dřep" />
        </Field>
        <Field id="name_en" label="Anglický název (nepovinné)">
          <Input id="name_en" name="name_en" maxLength={LIMITS.name} defaultValue={initial.name_en ?? ""} />
        </Field>
        <Field id="pattern" label="Pohybový vzor" error={err.pattern}>
          <select id="pattern" name="pattern" defaultValue={initial.pattern} className={selectCls}>
            {Object.entries(PATTERNS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field id="level" label="Úroveň" error={err.level}>
          <select id="level" name="level" defaultValue={initial.level} className={selectCls}>
            {Object.entries(LEVELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="unilateral" defaultChecked={initial.unilateral} className="size-4" />
        Cvičí se na každou stranu zvlášť
      </label>

      <ChipPicker name="primary_muscles" label="Hlavní svaly" options={MUSCLES} initial={initial.primary_muscles} error={err.primary_muscles} />
      <ChipPicker name="secondary_muscles" label="Vedlejší svaly" options={MUSCLES} initial={initial.secondary_muscles} />
      <ChipPicker name="equipment" label="Vybavení" options={EQUIPMENT} initial={initial.equipment} />

      <Field id="description" label="Popis" hint="Co to je a k čemu je cvik dobrý." error={err.description}>
        <textarea id="description" name="description" rows={3} maxLength={LIMITS.text} defaultValue={initial.description ?? ""} className={areaCls} />
      </Field>
      <Field id="setup" label="Výchozí pozice" error={err.setup}>
        <textarea id="setup" name="setup" rows={2} maxLength={LIMITS.text} defaultValue={initial.setup ?? ""} className={areaCls} />
      </Field>
      <Field id="steps" label="Provedení" hint="Každý krok na nový řádek." error={err.steps}>
        <textarea id="steps" name="steps" rows={5} defaultValue={initial.steps.join("\n")} className={areaCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="cues" label="Na co myslet" hint="Jedna rada na řádek." error={err.cues}>
          <textarea id="cues" name="cues" rows={3} defaultValue={initial.cues.join("\n")} className={areaCls} />
        </Field>
        <Field id="common_errors" label="Časté chyby" hint="Jedna chyba na řádek." error={err.common_errors}>
          <textarea id="common_errors" name="common_errors" rows={3} defaultValue={initial.common_errors.join("\n")} className={areaCls} />
        </Field>
      </div>
      <Field id="video_url" label="Odkaz na video (nepovinné)" hint="Např. YouTube. Musí začínat https://" error={err.video_url}>
        <Input id="video_url" name="video_url" type="url" defaultValue={initial.video_url ?? ""} placeholder="https://" />
      </Field>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Kdo cvik uvidí</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="visibility" value="private" defaultChecked={initial.visibility === "private"} /> Jen já
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="visibility" value="public" defaultChecked={initial.visibility === "public"} /> Veřejný: uvidí
          ho i ostatní uživatelé a můžou si ho zkopírovat
        </label>
      </fieldset>

      {state?.message && <p className="text-destructive text-sm">{state.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Ukládám…" : id ? "Uložit změny" : "Přidat cvik"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => history.back()}>
          Zrušit
        </Button>
      </div>
    </form>
  );
}
