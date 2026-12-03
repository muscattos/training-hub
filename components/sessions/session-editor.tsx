"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { SessionFormState } from "@/app/(owner)/(training)/sessions/actions";
import { Sheet } from "@/components/programs/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fold } from "@/lib/exercises/filter";
import { EQUIPMENT, MUSCLES, PATTERNS, label } from "@/lib/exercises/vocab";
import type { PickerExercise } from "@/lib/sessions/db";
import { labelItems, moveItem, newItem, SESSION_KINDS, sessionStats, type SessionInput, type SessionItem } from "@/lib/sessions/model";

const selectCls = "border-input bg-background h-9 w-full rounded-md border px-2 text-sm";
const areaCls = "border-input bg-background w-full rounded-md border px-3 py-2 text-sm leading-relaxed";
const small = "h-8 px-2 text-sm";

/** Session editor: header fields plus a list of exercise lines that can be added, reordered, joined into supersets and removed. */
export function SessionEditor({
  initial,
  exercises,
  action,
  submitLabel,
  showVisibility = true,
}: {
  initial: SessionInput;
  exercises: PickerExercise[];
  /** Server action bound on the page: create, update the template, or update one calendar copy. */
  action: (raw: SessionInput) => Promise<SessionFormState>;
  submitLabel: string;
  showVisibility?: boolean;
}) {
  const [s, setS] = useState<SessionInput>(initial);
  const [picking, setPicking] = useState(false);
  const [state, setState] = useState<SessionFormState>(null);
  const [pending, start] = useTransition();
  const err = state?.errors ?? {};
  const labels = labelItems(s.items);
  const stats = sessionStats(s.items);

  const patch = (p: Partial<SessionInput>) => setS((x) => ({ ...x, ...p }));
  const patchItem = (i: number, p: Partial<SessionItem>) => setS((x) => ({ ...x, items: x.items.map((it, k) => (k === i ? { ...it, ...p } : it)) }));
  const removeItem = (i: number) => setS((x) => ({ ...x, items: x.items.filter((_, k) => k !== i) }));
  const move = (i: number, dir: -1 | 1) => setS((x) => ({ ...x, items: moveItem(x.items, i, dir) }));
  const add = (e: { id: string | null; name: string }) => {
    setS((x) => ({ ...x, items: [...x.items, { ...newItem({ id: e.id ?? "", name: e.name }), exercise_id: e.id }] }));
    setPicking(false);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => setState(await action(s)));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="title">Název</Label>
          <Input id="title" value={s.title} maxLength={120} onChange={(e) => patch({ title: e.target.value })} placeholder="např. Síla A – dolní tělo" />
          {err.title && <p className="text-destructive text-xs">{err.title}</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kind">Typ</Label>
          <select id="kind" className={selectCls} value={s.kind} onChange={(e) => patch({ kind: e.target.value as SessionInput["kind"] })}>
            {Object.entries(SESSION_KINDS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="duration">Délka (min)</Label>
          <Input
            id="duration"
            inputMode="numeric"
            className="sm:w-28"
            value={s.duration_min ?? ""}
            placeholder={`~${stats.estMin}`}
            onChange={(e) => patch({ duration_min: e.target.value ? Number(e.target.value.replace(/\D/g, "")) || null : null })}
          />
          {err.duration_min && <p className="text-destructive text-xs">{err.duration_min}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Poznámka k jednotce</Label>
        <textarea id="description" rows={2} className={areaCls} value={s.description ?? ""} onChange={(e) => patch({ description: e.target.value || null })} placeholder="Cíl, rozcvičení, na co si dát pozor…" />
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Cviky</h2>
          <span className="text-muted-foreground text-xs">
            {stats.exercises} cviků · {stats.sets} sérií · odhad ~{stats.estMin} min
          </span>
        </div>
        {err.items && <p className="text-destructive text-xs">{err.items}</p>}
        {labels.map((it) => {
          const i = it.index;
          const e = (k: string) => err[`items.${i}.${k}`];
          return (
            <div key={i} className="bg-card flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex items-start gap-2">
                <span className="bg-primary/15 text-primary flex h-7 min-w-9 items-center justify-center rounded-md px-1.5 text-sm font-semibold">{it.label}</span>
                <span className="min-w-0 flex-1 pt-0.5 font-medium break-words">{it.name}</span>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Posunout nahoru" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Posunout dolů" disabled={i === s.items.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Odebrat cvik" onClick={() => removeItem(i)}>
                  <Trash2 />
                </Button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <Field label="Série" error={e("sets")}>
                  <Input className={small} inputMode="numeric" value={it.sets || ""} onChange={(ev) => patchItem(i, { sets: Number(ev.target.value.replace(/\D/g, "")) })} />
                </Field>
                <Field label="Opak." error={e("reps")}>
                  <Input className={small} value={it.reps} maxLength={40} onChange={(ev) => patchItem(i, { reps: ev.target.value })} placeholder="8-10" />
                </Field>
                <Field label="Zátěž">
                  <Input className={small} value={it.load ?? ""} maxLength={40} onChange={(ev) => patchItem(i, { load: ev.target.value || null })} placeholder="kg / RPE" />
                </Field>
                <Field label="Pauza s" error={e("rest_s")}>
                  <Input
                    className={small}
                    inputMode="numeric"
                    value={it.rest_s ?? ""}
                    onChange={(ev) => patchItem(i, { rest_s: ev.target.value === "" ? null : Number(ev.target.value.replace(/\D/g, "")) })}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-[1fr_3fr] gap-2">
                <Input className={small} value={it.tempo ?? ""} maxLength={40} onChange={(ev) => patchItem(i, { tempo: ev.target.value || null })} placeholder="Tempo" aria-label="Tempo" />
                <Input className={small} value={it.note ?? ""} maxLength={300} onChange={(ev) => patchItem(i, { note: ev.target.value || null })} placeholder="Poznámka" aria-label="Poznámka" />
              </div>
              {i > 0 && (
                <label className="text-muted-foreground flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={it.superset} onChange={(ev) => patchItem(i, { superset: ev.target.checked })} />
                  Supersérie s předchozím cvikem (střídat bez pauzy)
                </label>
              )}
            </div>
          );
        })}
        <Button type="button" variant="outline" onClick={() => setPicking(true)}>
          <Plus /> Přidat cvik
        </Button>
      </section>

      {showVisibility && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Kdo jednotku uvidí</legend>
          {(["private", "public"] as const).map((v) => (
            <label key={v} className="flex items-center gap-2 text-sm">
              <input type="radio" name="visibility" checked={s.visibility === v} onChange={() => patch({ visibility: v })} />
              {v === "private" ? "Jen já" : "Veřejná: uvidí ji i ostatní uživatelé a můžou si ji zkopírovat"}
            </label>
          ))}
        </fieldset>
      )}

      {state?.message && <p className="text-destructive text-sm">{state.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Ukládám…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={() => history.back()}>
          Zrušit
        </Button>
      </div>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Přidat cvik">
        {picking && <ExercisePicker exercises={exercises} onPick={add} />}
      </Sheet>
    </form>
  );
}

function Field({ label: text, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-muted-foreground text-[11px]">{text}</span>
      {children}
      {error && <span className="text-destructive text-[11px] leading-tight">{error}</span>}
    </label>
  );
}

/** Search the library; if nothing fits, the typed text can be added as a free-text exercise. */
function ExercisePicker({ exercises, onPick }: { exercises: PickerExercise[]; onPick: (e: { id: string | null; name: string }) => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const hay = (e: PickerExercise) =>
      fold([e.name, e.name_en ?? "", label(PATTERNS, e.pattern), ...e.primary_muscles.map((m) => label(MUSCLES, m)), ...e.equipment.map((x) => label(EQUIPMENT, x))].join(" "));
    return exercises.filter((e) => words.every((w) => hay(e).includes(w))).slice(0, 50);
  }, [q, exercises]);

  return (
    <div className="flex flex-col gap-3">
      <Input autoFocus type="search" placeholder="Hledat cvik (dřep, záda, kettlebell…)" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="flex max-h-[55dvh] flex-col gap-1 overflow-y-auto">
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onPick({ id: e.id, name: e.name })} className="hover:bg-accent flex w-full flex-col items-start rounded-md px-2 py-1.5 text-left">
              <span className="text-sm font-medium">{e.name}</span>
              <span className="text-muted-foreground text-xs">
                {label(PATTERNS, e.pattern)} · {e.primary_muscles.map((m) => label(MUSCLES, m)).join(", ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {q.trim() && (
        <Button type="button" variant="outline" onClick={() => onPick({ id: null, name: q.trim().slice(0, 120) })}>
          <Plus /> Přidat „{q.trim()}“ jen jako text
        </Button>
      )}
    </div>
  );
}
