"use client";

import { useMemo, useState } from "react";
import { ExerciseDetail } from "@/components/programs/exercise-detail";
import { ExerciseProgress } from "@/components/programs/exercise-progress";
import { Input } from "@/components/ui/input";
import { CATEGORY_LABELS } from "@/lib/programs/document";
import { equipmentOptions, filterExercises, type LibraryFilter } from "@/lib/programs/library";
import type { Library } from "@/lib/programs/library-db";
import { EVIDENCE } from "@/lib/programs/schema";
import type { Exercise } from "@/lib/programs/types";

const selectCls = "border-input bg-background h-9 min-w-0 rounded-md border px-2 text-sm";

/** Searchable exercise library with filters, full descriptions, alternatives and logged progress. */
export function ExerciseLibrary({ library }: { library: Library }) {
  const [f, setF] = useState<LibraryFilter>({ q: "", category: "", equipment: "", evidence: "" });
  const set = (k: keyof LibraryFilter) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const byId = useMemo(() => Object.fromEntries(library.exercises.map((e) => [e.exercise_id, e as Exercise])), [library.exercises]);
  const equipment = useMemo(() => equipmentOptions(library.exercises), [library.exercises]);
  const categories = useMemo(() => [...new Set(library.exercises.map((e) => e.category))], [library.exercises]);
  const logged = useMemo(() => new Set(library.sets.map((s) => s.exercise_id)), [library.sets]);
  const list = filterExercises(library.exercises, f);
  const active = f.q || f.category || f.equipment || f.evidence;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Input type="search" placeholder="Hledat cvik (např. dřep, hip, kettlebell)" value={f.q} onChange={set("q")} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select className={selectCls} value={f.category} onChange={set("category")} aria-label="Kategorie">
            <option value="">Všechny kategorie</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c] ?? c}
              </option>
            ))}
          </select>
          <select className={selectCls} value={f.equipment} onChange={set("equipment")} aria-label="Vybavení">
            <option value="">Jakékoli vybavení</option>
            {equipment.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value} ({o.count})
              </option>
            ))}
          </select>
          <select className={selectCls} value={f.evidence} onChange={set("evidence")} aria-label="Štítek důkazů">
            <option value="">Jakýkoli štítek důkazů</option>
            {EVIDENCE.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </div>
        <div className="text-muted-foreground flex items-center justify-between text-xs">
          <span>
            {list.length} z {library.exercises.length} cviků
          </span>
          {active && (
            <button className="underline" onClick={() => setF({ q: "", category: "", equipment: "", evidence: "" })}>
              Zrušit filtry
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {list.map((e) => (
          <details key={e.exercise_id} id={e.exercise_id} className="bg-card scroll-mt-20 rounded-xl border p-3">
            <summary className="flex cursor-pointer list-none flex-col gap-1">
              <span className="font-medium break-words">{e.name_cs}</span>
              <span className="text-muted-foreground flex flex-wrap gap-x-2 text-xs">
                <span>{CATEGORY_LABELS[e.category] ?? e.category}</span>
                {e.equipment && <span>· {e.equipment}</span>}
                {e.evidence.length > 0 && <span>· {e.evidence.join(", ")}</span>}
                {e.uses > 0 ? <span>· v plánu {e.uses}×</span> : <span>· jen jako alternativa</span>}
                {logged.has(e.exercise_id) && <span className="text-primary">· zapsáno</span>}
              </span>
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <ExerciseDetail ex={e} exercises={byId} />
              {e.alternatives.length > 0 && (
                <div>
                  <div className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">Alternativy</div>
                  <ol className="flex flex-col gap-1 text-sm">
                    {e.alternatives.map((a) => (
                      <li key={a.rank}>
                        {a.rank}.{" "}
                        <a href={`#${a.id}`} className="underline-offset-2 hover:underline" onClick={() => setF({ q: "", category: "", equipment: "", evidence: "" })}>
                          {a.name}
                        </a>
                        {a.equipment && <span className="text-muted-foreground"> · {a.equipment}</span>}
                        {a.when && <span className="text-muted-foreground"> · {a.when}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <ExerciseProgress sets={library.sets} exerciseId={e.exercise_id} name={e.name_cs} />
            </div>
          </details>
        ))}
        {list.length === 0 && <p className="text-muted-foreground text-sm">Nic neodpovídá filtru.</p>}
      </div>
    </div>
  );
}
