"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { importProgram, type ProgramImportState } from "@/app/(owner)/(training)/programs/actions";
import { Button } from "@/components/ui/button";
import { KIND_LABELS } from "@/lib/programs/summary";
import type { Issue } from "@/lib/programs/types";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });

function IssueList({ issues, tone }: { issues: Issue[]; tone: "error" | "warning" }) {
  const shown = issues.slice(0, 100);
  return (
    <ul className={tone === "error" ? "text-destructive flex flex-col gap-1 text-sm" : "flex flex-col gap-1 text-sm text-amber-600 dark:text-amber-400"}>
      {shown.map((i, k) => (
        <li key={k} className="break-words">
          <span className="font-medium">
            {i.sheet}
            {i.row ? `, řádek ${i.row}` : ""}:
          </span>{" "}
          {i.message}
        </li>
      ))}
      {issues.length > shown.length && <li>… a dalších {issues.length - shown.length}</li>}
    </ul>
  );
}

export function ProgramImport() {
  const [state, action, pending] = useActionState<ProgramImportState, FormData>(importProgram, null);
  const form = useRef<HTMLFormElement>(null);
  // React resets a form after a form action, which would empty the file input between "check" and "save".
  // So the file is kept here and the action is called by hand.
  const file = useRef<File | null>(null);

  useEffect(() => {
    if (state?.stage === "done") {
      form.current?.reset();
      file.current = null;
    }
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
  const s = preview?.summary;

  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">
        Nahraj program jako .xlsx podle šablony (listy Meta, Phases, Weeks, Sessions, SessionItems, Exercises,
        Alternatives, Tests, Gates, Sources). Nejdřív uvidíš kontrolu a náhled, uloží se až po potvrzení jako nová verze.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="file"
          type="file"
          required
          onChange={(e) => (file.current = e.target.files?.[0] ?? null)}
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="file:border-input file:bg-secondary max-w-full min-w-0 text-sm file:mr-3 file:rounded-md file:border file:px-3 file:py-1.5"
        />
        <Button type="submit" name="step" value="preview" variant="outline" disabled={pending}>
          {pending ? "Kontroluji…" : "Zkontrolovat"}
        </Button>
      </div>

      {state?.stage === "error" && <p className="text-destructive text-sm">{state.message}</p>}
      {state?.stage === "done" && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          Uloženo: {state.title}, verze {state.versionNo}. Je teď aktivní
          {state.calendar !== null ? ` a ${state.calendar} jednotek je v kalendáři.` : "."}
          {state.calendarError && (
            <span className="text-destructive block">Do kalendáře se nepřenesla: {state.calendarError}</span>
          )}
        </p>
      )}

      {preview && (
        <div className="flex flex-col gap-3">
          {preview.errors.length > 0 ? (
            <>
              <p className="text-sm">
                <strong>{preview.fileName}</strong>: {preview.errors.length} chyb, soubor se neuloží. Oprav je v Excelu a nahraj
                ho znovu.
              </p>
              <IssueList issues={preview.errors} tone="error" />
            </>
          ) : (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              <strong>{preview.fileName}</strong>: kontrola prošla bez chyb.
            </p>
          )}
          {preview.warnings.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm">Varování ({preview.warnings.length}), import nebrání</summary>
              <div className="mt-2">
                <IssueList issues={preview.warnings} tone="warning" />
              </div>
            </details>
          )}

          {s && (
            <div className="flex flex-col gap-3 rounded-xl border p-4">
              <div>
                <div className="font-semibold">{s.title}</div>
                <div className="text-muted-foreground text-sm">
                  {day(s.startDate)}
                  {s.targetDate ? ` → ${day(s.targetDate)}` : ""} · {s.counts.weeks} týdnů · {s.counts.sessions} jednotek ·{" "}
                  {s.counts.items} položek · {s.counts.exercises} cviků · {s.counts.tests} testů · {s.counts.gates} bran ·{" "}
                  {s.counts.sources} zdrojů
                </div>
                {s.versionNote && <p className="text-muted-foreground mt-1 text-xs">{s.versionNote}</p>}
              </div>
              <ul className="flex flex-col gap-1 text-sm">
                {s.phases.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="text-muted-foreground">t. {p.weeks}</span> {p.name}
                    </span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">{p.sessions} jedn.</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5">
                {s.kinds.map((k) => (
                  <span key={k.kind} className="bg-secondary rounded-full px-2.5 py-0.5 text-xs">
                    {KIND_LABELS[k.kind] ?? k.kind} {k.count}
                  </span>
                ))}
              </div>
              <div>
                <Button type="submit" name="step" value="commit" disabled={pending}>
                  {pending ? "Ukládám…" : `Uložit jako verzi ${preview.nextVersionNo ?? 1}`}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
