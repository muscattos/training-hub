import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PrintButton } from "@/components/programs/print-button";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORY_LABELS, WEEK_TYPE_LABELS, structureDocument, type DocWeek } from "@/lib/programs/document";
import type { ProgramDocument } from "@/lib/programs/document-db";
import { KIND_LABELS } from "@/lib/programs/summary";
import type { Exercise } from "@/lib/programs/types";
import { BLOCK_LABELS, formatClock, groupItems } from "@/lib/programs/workout";
import { cn } from "@/lib/utils";

const EVIDENCE_TONE: Record<string, string> = {
  Silné: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 print:text-emerald-700",
  Střední: "bg-sky-500/15 text-sky-700 dark:text-sky-400 print:text-sky-700",
  Slabé: "bg-amber-500/15 text-amber-700 dark:text-amber-400 print:text-amber-700",
  Praxe: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 print:text-zinc-700",
  Experimentální: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-400 print:text-fuchsia-700",
};

const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });
const exAnchor = (id: string) => `cvik-${id}`;

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("bg-secondary inline-block rounded-full px-2 py-0.5 text-xs whitespace-nowrap", className)}>{children}</span>;
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="border-primary scroll-mt-20 border-l-4 pl-3 text-xl font-semibold tracking-tight break-after-avoid">
      {children}
    </h2>
  );
}

function WeekSection({ week, doc, exercises, shared }: { week: DocWeek; doc: ProgramDocument; exercises: Map<string, Exercise>; shared: boolean }) {
  return (
    <section id={`tyden-${week.week_no}`} className="flex scroll-mt-20 flex-col gap-3 print:block print:space-y-3 print:break-before-page">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-lg font-semibold">Týden {week.week_no}</h3>
        <span className="text-muted-foreground text-sm">od {longDay(week.start_date)}</span>
        <Chip className={week.type === "build" ? "" : "bg-primary/15 text-primary"}>{WEEK_TYPE_LABELS[week.type] ?? week.type}</Chip>
      </div>
      {(week.focus || week.ruck_plan || week.notes) && (
        <div className="text-sm">
          {week.focus && <p>{week.focus}</p>}
          {week.ruck_plan && week.ruck_plan !== "—" && <p className="text-muted-foreground">Ruck: {week.ruck_plan}</p>}
          {week.notes && <p className="text-muted-foreground">{week.notes}</p>}
        </div>
      )}
      {week.sessions.map((s) => (
        <article key={s.session_id} id={`jednotka-${s.session_id}`} className="bg-card scroll-mt-20 rounded-2xl border p-4 break-inside-avoid">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-muted-foreground text-xs">
                {s.day} {shortDay(s.date)} · {KIND_LABELS[s.kind] ?? s.kind}
                {s.duration_min ? ` · ${s.duration_min} min` : ""}
                {s.gate_required ? ` · brána ${s.gate_required}` : ""}
              </div>
              <h4 className="font-semibold break-words">{s.title}</h4>
            </div>
            {!shared && (
              <Link
                href={`/programs/${encodeURIComponent(doc.programId)}/session/${encodeURIComponent(s.session_id)}`}
                className="text-primary shrink-0 text-sm underline-offset-2 hover:underline print:hidden"
              >
                Trénovat →
              </Link>
            )}
          </div>
          {s.notes && <p className="text-muted-foreground mt-1 text-sm">{s.notes}</p>}
          {groupItems(s.items).map((b, bi) => (
            <div key={bi} className="mt-3">
              <div className="text-muted-foreground mb-1 text-[11px] font-semibold tracking-wider uppercase">{BLOCK_LABELS[b.block] ?? b.block}</div>
              <ol className="flex flex-col gap-1.5">
                {b.groups.map((g, gi) => (
                  <li key={gi} className={cn("flex flex-col gap-1.5", g.superset && "border-primary/60 border-l-2 pl-2")}>
                    {g.items.map((it) => (
                      <div key={it.item_order} className="text-sm">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          {g.superset && <span className="text-primary text-xs font-semibold">{g.superset}</span>}
                          <a href={`#${exAnchor(it.exercise_id)}`} className="font-medium underline-offset-2 hover:underline">
                            {exercises.get(it.exercise_id)?.name_cs ?? it.exercise_id}
                          </a>
                          <span className="tabular-nums">
                            {it.sets} × {it.reps}
                            {it.side === "each" && !/strana/i.test(it.reps) ? " / strana" : ""}
                          </span>
                          {it.load && <Chip>{it.load}</Chip>}
                          {it.tempo && <Chip>tempo {it.tempo}</Chip>}
                          {it.rest_s ? <Chip>pauza {formatClock(it.rest_s)}</Chip> : null}
                          {it.evidence && <Chip className={EVIDENCE_TONE[it.evidence]}>{it.evidence}</Chip>}
                        </div>
                        {it.note && <p className="text-muted-foreground text-xs">{it.note}</p>}
                      </div>
                    ))}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </article>
      ))}
      {week.sessions.length === 0 && <p className="text-muted-foreground text-sm">Bez jednotek.</p>}
    </section>
  );
}

function ExerciseEntry({ ex, alternatives, exercises }: { ex: Exercise; alternatives: ReturnType<typeof structureDocument>["alternatives"]; exercises: Map<string, Exercise> }) {
  const name = (id: string | null) => (id ? (exercises.get(id)?.name_cs ?? id) : null);
  const steps = ex.execution?.split("|").map((s) => s.trim()).filter(Boolean) ?? [];
  const row = (label: string, text: string | null) =>
    text ? (
      <p>
        <span className="text-muted-foreground font-medium">{label}: </span>
        {text}
      </p>
    ) : null;
  const alts = alternatives.get(ex.exercise_id) ?? [];
  return (
    <article id={exAnchor(ex.exercise_id)} className="bg-card scroll-mt-20 rounded-2xl border p-4 text-sm break-inside-avoid">
      <h4 className="font-semibold">
        {ex.name_cs}
        {ex.name_en && <span className="text-muted-foreground font-normal"> · {ex.name_en}</span>}
      </h4>
      {ex.equipment && <p className="text-muted-foreground text-xs">{ex.equipment}</p>}
      <div className="mt-2 flex flex-col gap-1">
        {row("Co to je", ex.what)}
        {row("K čemu", ex.purpose)}
        {row("Nastavení", ex.setup)}
        {steps.length > 0 && (
          <div>
            <span className="text-muted-foreground font-medium">Provedení:</span>
            <ol className="list-decimal pl-5">
              {steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        )}
        {row("Na co myslet", ex.cues)}
        {row("Časté chyby", ex.common_errors)}
        {ex.knee_notes && (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2">
            <span className="font-medium text-amber-700 dark:text-amber-400 print:text-amber-700">Koleno: </span>
            {ex.knee_notes}
          </p>
        )}
        {(ex.regression_id || ex.progression_id) && (
          <p>
            {ex.regression_id && (
              <>
                Lehčí: <a className="underline" href={`#${exAnchor(ex.regression_id)}`}>{name(ex.regression_id)}</a>.{" "}
              </>
            )}
            {ex.progression_id && (
              <>
                Těžší: <a className="underline" href={`#${exAnchor(ex.progression_id)}`}>{name(ex.progression_id)}</a>.
              </>
            )}
          </p>
        )}
        {alts.length > 0 && (
          <div>
            <span className="text-muted-foreground font-medium">Alternativy:</span>
            <ol className="list-decimal pl-5">
              {alts.map((a) => (
                <li key={a.rank}>
                  <a className="underline-offset-2 hover:underline" href={`#${exAnchor(a.alt_exercise_id)}`}>
                    {name(a.alt_exercise_id)}
                  </a>
                  {[a.equipment, a.when].filter(Boolean).length > 0 && (
                    <span className="text-muted-foreground"> · {[a.equipment, a.when].filter(Boolean).join(" · ")}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
        {ex.video_url && (
          <a className="text-primary break-all underline" href={ex.video_url} target="_blank" rel="noreferrer">
            {ex.video_url}
          </a>
        )}
        {ex.sources && <p className="text-muted-foreground text-xs">Zdroje: {ex.sources}</p>}
      </div>
    </article>
  );
}

/** The whole program as one readable (and printable) document. */
/** `progressHref` links the progress page; `shared` hides owner-only links (training mode, program list). */
export function ProgramDocumentView({ doc, progressHref, shared = false }: { doc: ProgramDocument; progressHref: string; shared?: boolean }) {
  const s = structureDocument(doc);
  const { meta } = doc;

  const toc = (
    <nav className="flex flex-col gap-0.5 text-sm">
      <a href="#uvod" className="hover:text-primary py-0.5">Úvod</a>
      <a href="#brany" className="hover:text-primary py-0.5">Brány</a>
      <a href="#testy" className="hover:text-primary py-0.5">Testy a cíle</a>
      {s.phases.map((p) => (
        <div key={p.phase_id} className="flex flex-col">
          <a href={`#faze-${p.phase_id}`} className="hover:text-primary py-0.5 font-medium">
            {p.name}
          </a>
          <div className="flex flex-wrap gap-1 py-0.5 pl-2">
            {p.weeks.map((w) => (
              <a key={w.week_no} href={`#tyden-${w.week_no}`} className="bg-secondary hover:bg-primary/20 rounded px-1.5 text-xs tabular-nums">
                {w.week_no}
              </a>
            ))}
          </div>
        </div>
      ))}
      <a href="#knihovna" className="hover:text-primary py-0.5">Knihovna cviků</a>
      <a href="#zdroje" className="hover:text-primary py-0.5">Zdroje</a>
    </nav>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 print:block print:space-y-2">
        {!shared && (
          <Link href="/programs" className="text-muted-foreground flex items-center gap-1 text-sm print:hidden">
            <ChevronLeft className="size-4" /> Programy
          </Link>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight break-words">{meta.title}</h1>
            <p className="text-muted-foreground text-sm">
              {longDay(meta.start_date)}
              {meta.target_date ? ` → ${longDay(meta.target_date)}` : ""} · verze {doc.versionNo}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Link href={progressHref} className={buttonVariants({ variant: "outline" })}>
              Progrese a testy
            </Link>
            <PrintButton />
          </div>
        </div>
      </div>

      <details className="rounded-2xl border p-3 lg:hidden print:hidden">
        <summary className="cursor-pointer font-medium">Obsah</summary>
        <div className="mt-2">{toc}</div>
      </details>

      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] print:block">
        <aside className="hidden lg:block print:hidden">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pr-2">{toc}</div>
        </aside>

        <div className="flex min-w-0 flex-col gap-10 print:block print:space-y-8">
          <section className="flex flex-col gap-3 print:block print:space-y-3">
            <H2 id="uvod">Úvod</H2>
            {meta.version_note && <p className="text-sm">{meta.version_note}</p>}
            <p className="text-muted-foreground text-sm">
              {doc.weeks.length} týdnů · {doc.sessions.length} jednotek · {doc.exercises.length} cviků · {doc.tests.length} testů
            </p>
            <div className="flex flex-col gap-2 print:block print:space-y-2">
              {s.phases.map((p) => (
                <div key={p.phase_id} className="rounded-xl border p-3 text-sm break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <a href={`#faze-${p.phase_id}`} className="font-medium underline-offset-2 hover:underline">
                      {p.name}
                    </a>
                    <span className="text-muted-foreground text-xs tabular-nums">
                      týden {p.week_from === p.week_to ? p.week_from : `${p.week_from}–${p.week_to}`}
                    </span>
                  </div>
                  {p.goal && <p>{p.goal}</p>}
                  {p.notes && <p className="text-muted-foreground">{p.notes}</p>}
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3 print:block print:space-y-3">
            <H2 id="brany">Brány</H2>
            {doc.gates.map((g) => (
              <div key={g.gate_id} className="rounded-xl border p-3 text-sm break-inside-avoid">
                <div className="flex items-center gap-2">
                  <Chip className="bg-primary/15 text-primary font-semibold">{g.gate_id}</Chip>
                  {g.evidence && <span className="text-muted-foreground text-xs">{g.evidence}</span>}
                </div>
                {g.unlocks && <p className="mt-1"><span className="text-muted-foreground font-medium">Odemyká: </span>{g.unlocks}</p>}
                {g.criteria && <p><span className="text-muted-foreground font-medium">Kritéria: </span>{g.criteria}</p>}
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-3 print:block print:space-y-3">
            <H2 id="testy">Testy a cíle</H2>
            <div className="flex flex-col gap-2 print:block print:space-y-2">
              {doc.tests.map((t) => (
                <div key={t.test_id} className="rounded-xl border p-3 text-sm break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{t.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {t.unit}
                      {t.unit ? " · " : ""}
                      {t.better === "higher" ? "víc je lépe" : "míň je lépe"}
                    </span>
                  </div>
                  {t.protocol && <p className="text-muted-foreground">{t.protocol}</p>}
                  <div className="mt-1 flex flex-wrap gap-1.5 tabular-nums">
                    {(["target_c1", "target_c2", "target_c3", "target_c4"] as const).map((k, i) =>
                      t[k] !== null ? <Chip key={k}>C{i + 1}: {t[k]}</Chip> : null,
                    )}
                    {t.norm_spec_l1 !== null && <Chip className="bg-primary/15 text-primary">norma L1: {t.norm_spec_l1}</Chip>}
                    {t.norm_annual !== null && <Chip>roční: {t.norm_annual}</Chip>}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {s.phases.map((p) => (
            <section key={p.phase_id} className="flex flex-col gap-6 print:block print:space-y-6">
              <H2 id={`faze-${p.phase_id}`}>
                {p.name} <span className="text-muted-foreground text-base font-normal">· týden {p.week_from === p.week_to ? p.week_from : `${p.week_from}–${p.week_to}`}</span>
              </H2>
              {p.goal && <p className="-mt-3 text-sm">{p.goal}</p>}
              {p.weeks.map((w) => (
                <WeekSection key={w.week_no} week={w} doc={doc} exercises={s.exercises} shared={shared} />
              ))}
            </section>
          ))}
          {s.orphanWeeks.map((w) => (
            <WeekSection key={w.week_no} week={w} doc={doc} exercises={s.exercises} shared={shared} />
          ))}

          <section className="flex flex-col gap-4 print:block print:space-y-4 print:break-before-page">
            <H2 id="knihovna">Knihovna cviků</H2>
            {s.library.map((g) => (
              <div key={g.category} className="flex flex-col gap-2 print:block print:columns-2 print:gap-4 print:space-y-0 [&>article]:print:mb-3">
                <h3 className="text-lg font-semibold">{CATEGORY_LABELS[g.category] ?? g.category}</h3>
                {g.exercises.map((e) => (
                  <ExerciseEntry key={e.exercise_id} ex={e} alternatives={s.alternatives} exercises={s.exercises} />
                ))}
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-3 print:block print:space-y-3 print:break-before-page">
            <H2 id="zdroje">Zdroje</H2>
            <ul className="flex flex-col gap-1.5 text-sm">
              {doc.sources.map((src) => (
                <li key={src.source_id} className="break-words">
                  <span className="font-medium">{src.source_id}</span> {src.citation}
                  {src.evidence_rating && <Chip className={cn("ml-1", EVIDENCE_TONE[src.evidence_rating])}>{src.evidence_rating}</Chip>}
                  {src.url && (
                    <a href={src.url} target="_blank" rel="noreferrer" className="text-primary ml-1 break-all underline">
                      {src.url}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
