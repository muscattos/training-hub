"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { importPlan, type ImportActionState } from "@/app/(owner)/(plan)/calendar/actions";
import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/calendar/category";
import { formatDistance, formatDuration } from "@/lib/format";

function dayText(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric", year: "numeric" });
}

export function PlanImport({
  onImported,
  importAction = importPlan,
}: {
  onImported: () => void;
  /** Defaults to the owner's import; the coach's share link passes its own, bound to the token. */
  importAction?: (prev: ImportActionState, form: FormData) => Promise<ImportActionState>;
}) {
  const [state, action, pending] = useActionState<ImportActionState, FormData>(importAction, null);
  const form = useRef<HTMLFormElement>(null);
  // React resets a form after a form action, which would empty the file input between "preview" and "import"
  // (the import button then did nothing). So the file is kept here and the action is called by hand.
  const file = useRef<File | null>(null);

  useEffect(() => {
    if (state?.stage === "done") {
      form.current?.reset();
      file.current = null;
      onImported();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const fd = new FormData();
    fd.set("step", submitter?.value ?? "preview");
    if (file.current) fd.set("file", file.current);
    startTransition(() => action(fd));
  }

  const preview = state?.stage === "preview" ? state : null;
  const newCount = preview ? preview.preview.plans.length - preview.duplicates : 0;

  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Nahraj plán jako .xlsx (list „Plan“) nebo .csv. Nejdřív uvidíš náhled, nic se neuloží, dokud import nepotvrdíš.
        Šablona:{" "}
        <a className="underline" href="/api/plan/template?format=xlsx">
          Excel
        </a>{" "}
        ·{" "}
        <a className="underline" href="/api/plan/template?format=csv">
          CSV
        </a>
        . Sloupec <em>Struktura</em> používá zápis jako <code>WU 15&apos; Z1-2; 6×(800m Z4 / 2&apos; Z1); CD 10&apos;</code>.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="file"
          type="file"
          required
          onChange={(e) => (file.current = e.target.files?.[0] ?? null)}
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="file:border-input file:bg-secondary max-w-full text-sm file:mr-3 file:rounded-md file:border file:px-3 file:py-1.5"
        />
        <Button type="submit" name="step" value="preview" variant="outline" disabled={pending}>
          {pending ? "Načítám…" : "Zobrazit náhled"}
        </Button>
      </div>

      {state?.stage === "error" && <p className="text-destructive text-sm">{state.message}</p>}
      {state?.stage === "done" && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          Importováno {state.inserted} tréninků{state.skipped ? `, ${state.skipped} přeskočeno (už v plánu)` : ""}.
        </p>
      )}

      {preview && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            <strong>{preview.fileName}</strong>: {preview.preview.plans.length} tréninků v pořádku
            {preview.duplicates ? `, z toho ${preview.duplicates} už v plánu je (přeskočí se)` : ""}
            {preview.preview.errors.length ? `, ${preview.preview.errors.length} řádků s chybou (neimportují se)` : ""}.
          </p>
          {preview.preview.errors.length > 0 && (
            <ul className="text-destructive list-disc pl-5 text-sm">
              {preview.preview.errors.map((e) => (
                <li key={e.row}>
                  Řádek {e.row}: {e.message}
                </li>
              ))}
            </ul>
          )}
          {preview.preview.plans.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="text-muted-foreground text-left text-xs">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Datum</th>
                    <th className="py-1 pr-3 font-medium">Sport</th>
                    <th className="py-1 pr-3 font-medium">Název</th>
                    <th className="py-1 pr-3 text-right font-medium">Trvání</th>
                    <th className="py-1 pr-3 text-right font-medium">Vzdálenost</th>
                    <th className="py-1 pr-3 font-medium">Zóna</th>
                    <th className="py-1 font-medium">Struktura</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.plans.map((p) => (
                    <tr key={p.row} className="border-t align-top">
                      <td className="py-1 pr-3 whitespace-nowrap">{dayText(p.date)}</td>
                      <td className="py-1 pr-3">{categoryLabel(p.sport)}</td>
                      <td className="py-1 pr-3">{p.title}</td>
                      <td className="py-1 pr-3 text-right">{p.planned_duration_s ? formatDuration(p.planned_duration_s) : "–"}</td>
                      <td className="py-1 pr-3 text-right">{p.planned_distance_m ? formatDistance(p.planned_distance_m) : "–"}</td>
                      <td className="py-1 pr-3">{p.target_zone ?? ""}</td>
                      <td className="text-muted-foreground py-1">
                        {p.structure ? (p.structure.steps ? `${p.structure.steps.length} kroky` : "jen text") : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {newCount > 0 && (
            <div>
              <Button type="submit" name="step" value="commit" disabled={pending}>
                {pending ? "Importuji…" : `Importovat ${newCount} tréninků`}
              </Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
