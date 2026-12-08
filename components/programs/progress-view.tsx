import Link from "next/link";
import { ChevronLeft, Trash2 } from "lucide-react";
import { deleteGateStatus, deleteTestResult } from "@/app/(owner)/(training)/programs/[id]/progress/actions";
import { ExerciseProgress } from "@/components/programs/exercise-progress";
import { LineChart } from "@/components/charts/line-chart";
import { GateForm, TestResultForm } from "@/components/programs/progress-forms";
import { SubmitIcon } from "@/components/ui/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProgressData } from "@/lib/programs/progress-db";
import { targetReached } from "@/lib/programs/progress";
import { asymmetry, asymmetryLimit, isBilateral, overLimit, pairBySide, SIDE_LABEL } from "@/lib/programs/sides";

const day = (d: string) => {
  const [y, m, dd] = d.split("-");
  return `${Number(dd)}. ${Number(m)}. ${y}`;
};
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("cs-CZ");
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");

function Chip({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "primary" | "good" | "warn" }) {
  const cls =
    tone === "warn"
      ? "bg-destructive/15 text-destructive"
      : tone === "good"
      ? "bg-success/15 text-success"
      : tone === "primary"
        ? "bg-primary/15 text-primary"
        : "bg-secondary text-secondary-foreground";
  return <span className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

/**
 * Compliance per week, gates G0–G3, tests against C1–C4 and exercise progress.
 * `edit` is set only on the owner page; the shared page renders the same view read-only.
 */
export function ProgressView({
  data,
  today,
  backHref,
  backLabel,
  edit = false,
}: {
  data: ProgressData;
  today: string;
  backHref: string;
  backLabel: string;
  edit?: boolean;
}) {
  const achieved = new Map<string, string>();
  for (const g of data.gateStatus) if (!achieved.has(g.gate_id)) achieved.set(g.gate_id, g.achieved_on);
  const resultsOf = (id: string) => data.results.filter((r) => r.test_id === id);
  const logged = [...new Set(data.sets.map((s) => s.exercise_id))]
    .map((id) => ({ id, name: data.names[id] ?? id, n: data.sets.filter((s) => s.exercise_id === id).length }))
    .sort((a, b) => b.n - a.n);
  const tests = [...data.tests].sort((a, b) => Number(resultsOf(b.test_id).length > 0) - Number(resultsOf(a.test_id).length > 0));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href={backHref} className="text-muted-foreground flex items-center gap-1 text-sm">
          <ChevronLeft className="size-4" /> {backLabel}
        </Link>
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold">Progrese a testy</h1>
          <p className="text-muted-foreground text-sm">{data.title}</p>
        </div>
      </div>

      <Card id="plneni">
        <CardHeader>
          <CardTitle>Plnění plánu</CardTitle>
          <CardDescription>Odcvičené jednotky a série proti plánu za každý začatý týden. Mikrobloky mobility se nepočítají.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.weeks.length === 0 ? (
            <p className="text-muted-foreground text-sm">Program ještě nezačal.</p>
          ) : (
            <div className="-mx-1 overflow-x-auto px-1">
<table className="w-full text-sm tabular-nums">
              <thead className="text-muted-foreground text-xs">
                <tr className="text-left">
                  <th className="font-normal">Týden</th>
                  <th className="font-normal">Jednotky</th>
                  <th className="font-normal">Série</th>
                  <th className="text-right font-normal">Plnění</th>
                </tr>
              </thead>
              <tbody>
                {data.weeks.map((w) => (
                  <tr key={w.week_no} className="border-t">
                    <td className="py-1.5">
                      {w.week_no}
                      <span className="text-muted-foreground text-xs"> · od {day(w.start_date).replace(/ \d{4}$/, "")}</span>
                    </td>
                    <td>
                      {w.sessionsDone}/{w.sessionsPlanned}
                    </td>
                    <td>
                      {w.setsDone}/{w.setsPlanned}
                    </td>
                    <td className="text-right font-medium">{pct(w.setsDone, w.setsPlanned)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
</div>
          )}
        </CardContent>
      </Card>

      <Card id="brany">
        <CardHeader>
          <CardTitle>Brány kolene</CardTitle>
          <CardDescription>Brána odemyká náročnější práci. G0 platí od začátku, vyšší brány se zapisují po ověření.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {data.gates.map((g) => {
            const on = g.gate_id === "G0" ? null : achieved.get(g.gate_id);
            const ok = g.gate_id === "G0" || !!on;
            const records = data.gateStatus.filter((s) => s.gate_id === g.gate_id);
            return (
              <div key={g.gate_id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{g.gate_id}</span>
                  <Chip tone={ok ? "good" : "muted"}>{ok ? (on ? `splněno ${day(on)}` : "platí") : "zatím ne"}</Chip>
                </div>
                {g.unlocks && <p className="mt-1 text-sm">Odemyká: {g.unlocks}</p>}
                {g.criteria && <p className="text-muted-foreground mt-1 text-sm">Kritéria: {g.criteria}</p>}
                {records.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {records.map((r) => (
                      <li key={r.id} className="flex items-center gap-2">
                        <span>
                          {day(r.achieved_on)}
                          {r.note ? ` · ${r.note}` : ""}
                        </span>
                        {edit && (
                          <form action={deleteGateStatus}>
                            <input type="hidden" name="program_id" value={data.programId} />
                            <input type="hidden" name="id" value={r.id} />
                            <SubmitIcon className="text-muted-foreground hover:text-destructive p-1" aria-label="Smazat záznam">
                              <Trash2 className="size-3.5" />
                            </SubmitIcon>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {edit && g.gate_id !== "G0" && !on && (
                  <div className="mt-3">
                    <GateForm programId={data.programId} gateId={g.gate_id} today={today} />
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card id="testy">
        <CardHeader>
          <CardTitle>Testy</CardTitle>
          <CardDescription>Výsledky proti cílům C1–C4 (čárkované čáry v grafu). Testy s výsledky jsou nahoře.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {tests.map((t) => {
            const rs = resultsOf(t.test_id);
            if (isBilateral(t.protocol)) return <SidesTest key={t.test_id} t={t} rs={rs} data={data} today={today} edit={edit} />;
            const last = rs[rs.length - 1];
            const targets = [t.target_c1, t.target_c2, t.target_c3, t.target_c4];
            const refs = targets.flatMap((v, i) => (v === null ? [] : [{ label: `C${i + 1}`, value: v }]));
            const reached = last?.value != null ? targetReached(last.value, t.better, targets) : 0;
            const numeric = rs.filter((r) => r.value !== null).map((r) => ({ date: r.date, value: r.value! }));
            return (
              <details key={t.test_id} className="group rounded-lg border p-3">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 font-medium break-words">{t.name}</span>
                  <span className="flex items-center gap-2 text-sm tabular-nums">
                    {last ? (
                      <>
                        {last.value !== null ? fmt(last.value) : last.value_text} {t.unit && t.unit !== "pass/fail" ? t.unit : ""}
                        {reached > 0 && <Chip tone="good">C{reached}</Chip>}
                      </>
                    ) : (
                      <span className="text-muted-foreground">bez výsledku</span>
                    )}
                  </span>
                </summary>
                <div className="mt-3 flex flex-col gap-3">
                  <p className="text-muted-foreground text-xs">
                    {t.better === "lower" ? "Lepší je méně." : "Lepší je víc."}
                    {refs.length > 0 && ` Cíle: ${refs.map((r) => `${r.label} ${fmt(r.value)}`).join(", ")}.`}
                    {t.norm_spec_l1 !== null && ` Norma SpecS L1: ${fmt(t.norm_spec_l1)}.`}
                  </p>
                  {t.protocol && <p className="text-sm">{t.protocol}</p>}
                  {numeric.length > 0 && <LineChart points={numeric} refs={refs} unit={t.unit ?? ""} title={t.name} />}
                  <ResultList rs={rs} programId={data.programId} edit={edit} />
                  {edit && <TestResultForm programId={data.programId} testId={t.test_id} unit={t.unit} today={today} />}
                </div>
              </details>
            );
          })}
        </CardContent>
      </Card>

      <Card id="progrese">
        <CardHeader>
          <CardTitle>Progrese cviků</CardTitle>
          <CardDescription>Ze zapsaných sérií: odhad 1RM (Epley) a objem za den.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {logged.length === 0 && <p className="text-muted-foreground text-sm">Zatím žádné zapsané série. Objeví se po prvním tréninku.</p>}
          {logged.map((e) => (
            <details key={e.id} className="rounded-lg border p-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="min-w-0 font-medium break-words">{e.name}</span>
                <span className="text-muted-foreground text-xs tabular-nums">{e.n} sérií</span>
              </summary>
              <div className="mt-3">
                <ExerciseProgress sets={data.sets} exerciseId={e.id} name={e.name} />
              </div>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

type TestResults = ProgressData["results"];

function ResultList({ rs, programId, edit }: { rs: TestResults; programId: string; edit: boolean }) {
  if (!rs.length) return null;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {[...rs].reverse().map((r) => (
        <li key={r.id} className="flex items-center gap-2 tabular-nums">
          <span>
            {day(r.date)}
            {r.side ? ` ${SIDE_LABEL[r.side]}` : ""}: <span className="font-medium">{r.value !== null ? fmt(r.value) : r.value_text}</span>
            {r.note ? <span className="text-muted-foreground"> · {r.note}</span> : null}
          </span>
          {edit && (
            <form action={deleteTestResult}>
              <input type="hidden" name="program_id" value={programId} />
              <input type="hidden" name="id" value={r.id} />
              <SubmitIcon className="text-muted-foreground hover:text-destructive p-1" aria-label="Smazat výsledek">
                <Trash2 className="size-3.5" />
              </SubmitIcon>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A test measured on both sides: latest L and P, their asymmetry against the program's limit, both lines in one chart. */
function SidesTest({
  t,
  rs,
  data,
  today,
  edit,
}: {
  t: ProgressData["tests"][number];
  rs: TestResults;
  data: ProgressData;
  today: string;
  edit: boolean;
}) {
  const pairs = pairBySide(rs);
  const last = pairs[pairs.length - 1];
  const limit = asymmetryLimit(t.protocol);
  const over = last ? overLimit(last, limit) : null;
  const both = last && last.L !== null && last.R !== null ? asymmetry(last.L, last.R) : null;
  const unit = t.unit ?? "";
  const asym = both ? (limit?.kind === "absolute" ? `${fmt(both.absolute)} ${limit.unit}` : `${Math.round(both.percent)} %`) : null;
  const series = (side: "L" | "R") => pairs.flatMap((p) => (p[side] === null ? [] : [{ date: p.date, value: p[side]! }]));
  const val = (v: number | null) => (v === null ? "–" : fmt(v));

  return (
    <details className="group rounded-lg border p-3">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 font-medium break-words">{t.name}</span>
        <span className="flex items-center gap-2 text-sm tabular-nums">
          {last ? (
            <>
              L {val(last.L)} · P {val(last.R)} {unit}
              {asym && <Chip tone={over ? "warn" : over === false ? "good" : "muted"}>rozdíl {asym}</Chip>}
            </>
          ) : (
            <span className="text-muted-foreground">bez výsledku</span>
          )}
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-muted-foreground text-xs">
          {t.better === "lower" ? "Lepší je méně." : "Lepší je víc."} Měří se levá (L) i pravá (P) strana.
          {limit && ` Rozdíl stran do výběru nejvýš ${fmt(limit.value)} ${limit.unit}.`}
        </p>
        {t.protocol && <p className="text-sm">{t.protocol}</p>}
        <LineChart points={series("L")} second={{ label: "P", points: series("R") }} label="L" unit={unit} title={t.name} />
        <ResultList rs={rs} programId={data.programId} edit={edit} />
        {edit && <TestResultForm programId={data.programId} testId={t.test_id} unit={t.unit} today={today} sides />}
      </div>
    </details>
  );
}
