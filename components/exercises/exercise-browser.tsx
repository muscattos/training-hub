"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { EMPTY_FILTER, filterExercises, type ExerciseFilter } from "@/lib/exercises/filter";
import type { ExerciseRow } from "@/lib/exercises/types";
import { EQUIPMENT, LEVELS, MUSCLES, PATTERNS, label } from "@/lib/exercises/vocab";

const selectCls = "border-input bg-background h-9 min-w-0 rounded-md border px-2 text-sm";

/** Searchable list of the exercise library. Filtering runs in the browser (a few hundred rows). */
export function ExerciseBrowser({ exercises, userId }: { exercises: ExerciseRow[]; userId: string | null }) {
  const [f, setF] = useState<ExerciseFilter>(EMPTY_FILTER);
  const set = (k: keyof ExerciseFilter) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const list = useMemo(() => filterExercises(exercises, f, userId), [exercises, f, userId]);
  const mine = exercises.filter((e) => e.owner_id === userId).length;
  const active = f.q || f.pattern || f.muscle || f.equipment || f.source;

  // only offer values that occur in the library
  const used = useMemo(() => {
    const muscles = new Set<string>(), equipment = new Set<string>(), patterns = new Set<string>();
    for (const e of exercises) {
      patterns.add(e.pattern);
      e.primary_muscles.forEach((m) => muscles.add(m));
      e.secondary_muscles.forEach((m) => muscles.add(m));
      e.equipment.forEach((q) => equipment.add(q));
    }
    return { muscles, equipment, patterns };
  }, [exercises]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Input type="search" placeholder="Hledat (např. dřep, hýždě, kettlebell)" value={f.q} onChange={set("q")} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select className={selectCls} value={f.pattern} onChange={set("pattern")} aria-label="Pohybový vzor">
            <option value="">Všechny pohybové vzory</option>
            {Object.entries(PATTERNS).filter(([k]) => used.patterns.has(k)).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className={selectCls} value={f.muscle} onChange={set("muscle")} aria-label="Sval">
            <option value="">Všechny svaly</option>
            {Object.entries(MUSCLES).filter(([k]) => used.muscles.has(k)).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select className={selectCls} value={f.equipment} onChange={set("equipment")} aria-label="Vybavení">
            <option value="">Jakékoli vybavení</option>
            {Object.entries(EQUIPMENT).filter(([k]) => used.equipment.has(k)).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label="Zdroj"
            value={f.source}
            onChange={(source) => setF((s) => ({ ...s, source }))}
            options={[
              { value: "", label: "Vše" },
              { value: "builtin", label: "Základní" },
              { value: "mine", label: `Moje (${mine})` },
            ]}
          />
          <span className="text-muted-foreground text-xs">
            {list.length} z {exercises.length} cviků
            {active && (
              <button className="ml-2 underline" onClick={() => setF(EMPTY_FILTER)}>
                Zrušit filtry
              </button>
            )}
          </span>
        </div>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {list.map((e) => (
          <li key={e.id}>
            <Link href={`/exercises/${e.id}`} className="bg-card hover:border-primary/50 flex h-full flex-col gap-1 rounded-xl border p-3 transition-colors">
              <span className="flex items-start justify-between gap-2">
                <span className="font-medium break-words">{e.name}</span>
                {e.owner_id === userId && <span className="bg-primary/15 text-primary shrink-0 rounded-full px-2 py-0.5 text-[11px]">můj</span>}
              </span>
              <span className="text-muted-foreground flex flex-wrap gap-x-1.5 text-xs">
                <span>{label(PATTERNS, e.pattern)}</span>
                <span>· {e.primary_muscles.map((m) => label(MUSCLES, m)).join(", ")}</span>
                {e.equipment.length > 0 && <span>· {e.equipment.map((q) => label(EQUIPMENT, q)).join(", ")}</span>}
                <span>· {label(LEVELS, e.level)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && (
        <p className="text-muted-foreground text-sm">
          Nic neodpovídá filtru.{" "}
          <Link href="/exercises/new" className="text-primary">
            Přidat vlastní cvik
          </Link>
        </p>
      )}
    </div>
  );
}
