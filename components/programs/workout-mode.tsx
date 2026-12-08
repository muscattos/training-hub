"use client";

import Link from "next/link";
import { tick } from "@/lib/workout/haptics";
import { TEXTAREA_CLASS } from "@/lib/design/fields";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Check, ChevronLeft, Hourglass, Info, ShieldAlert } from "lucide-react";
import { finishWorkout, logSet, unlogSet } from "@/app/(owner)/(training)/programs/[id]/session/[sid]/actions";
import { Button } from "@/components/ui/button";
import { ExerciseDetail } from "@/components/programs/exercise-detail";
import { Sheet } from "@/components/programs/sheet";
import { LastTimeHint } from "@/components/workout/last-time-hint";
import { HoldTimerBar } from "@/components/workout/hold-timer-bar";
import { RestTimerBar } from "@/components/workout/rest-timer-bar";
import { useHoldTimer } from "@/components/workout/use-hold-timer";
import { holdSteps, parseHold, perSide, stepsTotal } from "@/lib/workout/hold";
import { useRestTimer } from "@/components/workout/use-rest-timer";
import { useWakeLock } from "@/components/workout/use-wake-lock";
import { useWorkoutDraft } from "@/components/workout/use-workout-draft";
import { SaveStatus } from "@/components/workout/save-status";
import { useSaveQueue } from "@/components/workout/use-save-queue";
import { WorkoutProgress } from "@/components/workout/workout-progress";
import type { SessionView } from "@/lib/programs/session-db";
import { KIND_LABELS } from "@/lib/programs/summary";
import {
  BLOCK_LABELS,
  KNEE_STOP_SIGNALS,
  formatClock,
  gateBlocked,
  groupItems,
  planDefaults,
  type WorkoutItem,
} from "@/lib/programs/workout";
import { cn } from "@/lib/utils";

const EVIDENCE_TONE: Record<string, string> = {
  Silné: "bg-success/15 text-success",
  Střední: "bg-info/15 text-info",
  Slabé: "bg-warning/15 text-warning",
  Praxe: "bg-muted text-muted-foreground",
  Experimentální: "border border-dashed border-muted-foreground/50 text-muted-foreground",
};

type SetState = { done: boolean; loadKg: string; reps: string; rir: string; saving?: boolean };
const key = (order: number, setNo: number) => `${order}-${setNo}`;
const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

function initialSets(view: SessionView): Record<string, SetState> {
  const out: Record<string, SetState> = {};
  const logged = new Map((view.log?.sets ?? []).map((s) => [key(s.item_order, s.set_no), s]));
  for (const it of view.items) {
    const d = planDefaults(it);
    for (let n = 1; n <= it.sets; n++) {
      const l = logged.get(key(it.item_order, n));
      out[key(it.item_order, n)] = l
        ? { done: true, loadKg: str(l.load_kg), reps: str(l.reps), rir: str(l.rir) }
        : { done: false, loadKg: str(d.loadKg), reps: str(d.reps), rir: str(d.rir) };
    }
  }
  return out;
}

export function WorkoutMode({ view }: { view: SessionView }) {
  const [logId, setLogId] = useState<string | null>(view.log?.id ?? null);
  const [finished, setFinished] = useState<string | null>(view.log?.finished_at ? (view.log.note ?? "Dokončeno") : null);
  const [sets, setSets] = useState(() => initialSets(view));
  const [swaps, setSwaps] = useState<Record<number, string>>(() => {
    const out: Record<number, string> = {};
    const planned = new Map(view.items.map((i) => [i.item_order, i.exercise_id]));
    for (const s of view.log?.sets ?? []) if (s.exercise_id_actual !== planned.get(s.item_order)) out[s.item_order] = s.exercise_id_actual;
    return out;
  });
  const [error, setError] = useState<string | null>(null);
  const timer = useRestTimer();
  const hold = useHoldTimer();
  const [detail, setDetail] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<WorkoutItem | null>(null);
  const [kneeOpen, setKneeOpen] = useState(false);
  const [signals, setSignals] = useState<string[]>([]);
  const [finishOpen, setFinishOpen] = useState(false);
  const [note, setNote] = useState("");
  const saves = useSaveQueue();
  const pending = saves.pending > 0;
  const logIdRef = useRef(logId);
  useEffect(() => {
    logIdRef.current = logId;
  }, [logId]);

  const blocks = useMemo(() => groupItems(view.items), [view.items]);
  const blocked = gateBlocked(view.session.gate_required, view.achievedGates);
  const total = Object.keys(sets).length;
  const done = Object.values(sets).filter((s) => s.done).length;

  useWakeLock();
  useWorkoutDraft({ key: `th-draft:program:${view.programId}:${view.session.session_id}`, sets, setSets, note, setNote, finished: !!finished });

  const actualId = useCallback((it: WorkoutItem) => swaps[it.item_order] ?? it.exercise_id, [swaps]);

  // Saves run one after another: two quick ticks before the first answer must not create two workout logs
  // (the second set would then end up in a log the page never loads again). Without signal they wait and retry.
  const { enqueue } = saves;
  const saveSet = useCallback(
    (it: WorkoutItem, setNo: number, s: SetState) => {
      const untick = () => setSets((prev) => ({ ...prev, [key(it.item_order, setNo)]: { ...prev[key(it.item_order, setNo)], done: false } }));
      void enqueue(async () => {
        const res = await logSet({
          programId: view.programId,
          versionId: view.versionId,
          sessionId: view.session.session_id,
          logId: logIdRef.current,
          itemOrder: it.item_order,
          setNo,
          exercisePlanned: it.exercise_id,
          exerciseActual: swaps[it.item_order] ?? it.exercise_id,
          reps: s.reps,
          loadKg: s.loadKg,
          loadText: s.loadKg === "" ? it.load : null,
          rir: s.rir,
        });
        if (res.ok) {
          logIdRef.current = res.logId;
          setLogId(res.logId);
          setError(null);
        } else {
          setError(`Sérii se nepodařilo uložit: ${res.error}`);
          untick();
        }
      }, (e) => {
        setError(`Sérii se nepodařilo uložit: ${e}`);
        untick();
      });
    },
    [enqueue, swaps, view.programId, view.versionId, view.session.session_id],
  );

  /** Runs the countdown for the next unchecked set of a timed line; the set is checked when it ends. */
  function startHold(it: WorkoutItem, items: WorkoutItem[], seconds: number) {
    const n = Array.from({ length: it.sets }, (_, i) => i + 1).find((no) => !sets[key(it.item_order, no)]?.done);
    if (!n) return;
    timer.stop();
    const name = view.exercises[actualId(it)]?.name_cs ?? it.exercise_id;
    hold.start(holdSteps(seconds, perSide(it.side, it.reps)), `${name} · série ${n}`, () => {
      if (!setsRef.current[key(it.item_order, n)]?.done) toggleRef.current(it, n, items);
    });
  }

  function toggle(it: WorkoutItem, setNo: number, groupItems: WorkoutItem[]) {
    const k = key(it.item_order, setNo);
    const s = sets[k];
    if (!s.done) {
      const next = { ...s, done: true };
      setSets((prev) => ({ ...prev, [k]: next }));
      tick();
      saveSet(it, setNo, next);
      // In a superset the pause comes after the last exercise of the round.
      const last = groupItems.at(-1)!;
      const restS = it.item_order === last.item_order ? (it.rest_s ?? 0) : 0;
      if (restS > 0) timer.start(restS, view.exercises[actualId(it)]?.name_cs ?? it.exercise_id);
    } else {
      setSets((prev) => ({ ...prev, [k]: { ...s, done: false } }));
      void enqueue(
        async () => {
          if (!logIdRef.current) return;
          const res = await unlogSet(logIdRef.current, it.item_order, setNo);
          if (!res.ok) setError(`Nepodařilo se odškrtnout: ${res.error}`);
        },
        (e) => setError(`Nepodařilo se odškrtnout: ${e}`),
      );
    }
  }

  // Latest sets and toggle for the hold countdown, which finishes after later renders.
  const setsRef = useRef(sets);
  const toggleRef = useRef(toggle);
  useEffect(() => {
    setsRef.current = sets;
    toggleRef.current = toggle;
  });

  // A ticked set that gets corrected is saved again shortly after typing stops (and at once on leaving the field).
  const pendingEdits = useRef<Record<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>>({});
  function flush(it: WorkoutItem, setNo: number) {
    const k = key(it.item_order, setNo);
    const p = pendingEdits.current[k];
    if (!p) return;
    clearTimeout(p.timer);
    delete pendingEdits.current[k];
    p.run();
  }

  function edit(it: WorkoutItem, setNo: number, field: "loadKg" | "reps" | "rir", value: string) {
    const k = key(it.item_order, setNo);
    const next = { ...sets[k], [field]: value };
    setSets((prev) => ({ ...prev, [k]: { ...prev[k], [field]: value } }));
    if (!next.done) return;
    const prev = pendingEdits.current[k];
    if (prev) clearTimeout(prev.timer);
    pendingEdits.current[k] = { run: () => saveSet(it, setNo, next), timer: setTimeout(() => flush(it, setNo), 800) };
  }

  function finish(stop: boolean) {
    void enqueue(async () => {
      const res = await finishWorkout({
        programId: view.programId,
        versionId: view.versionId,
        sessionId: view.session.session_id,
        logId: logIdRef.current,
        note: note || null,
        stopSignals: stop ? signals : [],
      });
      if (!res.ok) return setError(`Uložení selhalo: ${res.error}`);
      setLogId(res.logId);
      timer.stop();
      setKneeOpen(false);
      setFinishOpen(false);
      setFinished(stop ? "Zastaveno kvůli varovným signálům kolene." : "Jednotka je zapsaná.");
    }, (e) => setError(`Uložení selhalo: ${e}`));
  }

  const s = view.session;
  const dateText = new Date(`${s.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link href="/programs" className="text-muted-foreground flex items-center gap-1 text-sm">
          <ChevronLeft className="size-4" /> Programy
        </Link>
        <h1 className="font-display text-2xl leading-tight font-semibold">{s.title}</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">
          {dateText} · {KIND_LABELS[s.kind] ?? s.kind}
          {s.duration_min ? ` · ${s.duration_min} min` : ""}
          {view.week ? ` · týden ${view.week.week_no}` : ""}
          {view.phase ? ` · ${view.phase.name}` : ""}
        </p>
        {s.notes && <p className="text-sm">{s.notes}</p>}
      </div>

      {blocked && (
        <div className="flex gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-warning" />
          <div>
            <strong>Jednotka vyžaduje bránu {s.gate_required}, která ještě není splněná.</strong>
            {view.gate?.criteria && <p className="mt-1">Kritéria: {view.gate.criteria}</p>}
            <p className="mt-1">Odcvič ji jen po dohodě s fyzioterapeutem, jinak zvol regresi.</p>
          </div>
        </div>
      )}

      {finished ? (
        <div className="rounded-lg border p-4 text-sm">
          <p className="font-medium">{finished}</p>
          <p className="text-muted-foreground mt-1">
            Zapsáno {done} z {total} sérií.
          </p>
        </div>
      ) : (
        <WorkoutProgress done={done} total={total}>
          <Button variant="outline" size="sm" className="border-destructive/50 text-destructive" onClick={() => setKneeOpen(true)}>
            <ShieldAlert /> Koleno
          </Button>
          <Button size="sm" onClick={() => setFinishOpen(true)}>
            Dokončit
          </Button>
        </WorkoutProgress>
      )}

      <SaveStatus pending={saves.pending} waiting={saves.waiting} />
      {error && <p className="text-destructive text-sm">{error}</p>}

      {blocks.map((b, bi) => (
        <section key={bi} className="flex flex-col gap-2">
          <h2 className="label-caps">{BLOCK_LABELS[b.block] ?? b.block}</h2>
          {b.groups.map((g, gi) => (
            <div
              key={gi}
              className={cn("flex flex-col gap-2", g.superset && "border-muted-foreground/50 rounded-lg border border-dashed p-2")}
            >
              {g.superset && <div className="label-caps px-1">Supersérie {g.superset}</div>}
              {g.items.map((it) => {
                const exId = actualId(it);
                const ex = view.exercises[exId];
                const swapped = exId !== it.exercise_id;
                return (
                  <div key={it.item_order} className="bg-card rounded-lg border p-3">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => setDetail(exId)} className="min-w-0 flex-1 text-left">
                        <div className="flex items-center gap-1.5 font-medium">
                          <span className="min-w-0 break-words">{ex?.name_cs ?? exId}</span>
                          <Info className="text-muted-foreground size-4 shrink-0" />
                        </div>
                        {swapped && (
                          <div className="text-muted-foreground text-xs">místo: {view.exercises[it.exercise_id]?.name_cs ?? it.exercise_id}</div>
                        )}
                      </button>
                      {(view.alternatives[it.exercise_id]?.length ?? 0) > 0 && !finished && (
                        <Button variant="outline" size="sm" onClick={() => setSwapFor(it)}>
                          <ArrowLeftRight /> Vyměnit
                        </Button>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="bg-secondary rounded-sm px-2 py-0.5 font-medium">
                        {it.sets} × {it.reps}
                        {it.side === "each" && !/strana/i.test(it.reps) ? " / strana" : it.side === "left" ? " levá" : it.side === "right" ? " pravá" : ""}
                      </span>
                      {it.load && <span className="bg-secondary rounded-sm px-2 py-0.5">{it.load}</span>}
                      {it.tempo && <span className="bg-secondary rounded-sm px-2 py-0.5">tempo {it.tempo}</span>}
                      {it.rest_s ? <span className="bg-secondary rounded-sm px-2 py-0.5">pauza {formatClock(it.rest_s)}</span> : null}
                      {it.evidence && (
                        <span className={cn("rounded-sm px-2 py-0.5", EVIDENCE_TONE[it.evidence] ?? "bg-secondary")}>{it.evidence}</span>
                      )}
                    </div>
                    {it.note && <p className="text-muted-foreground mt-1.5 text-sm">{it.note}</p>}
                    <LastTimeHint last={view.last[exId]} targetReps={it.reps} />
                    {(() => {
                      const holdS = parseHold(it.reps);
                      if (!holdS || finished) return null;
                      const sides = perSide(it.side, it.reps);
                      const left = Array.from({ length: it.sets }, (_, i) => i + 1).some((no) => !sets[key(it.item_order, no)]?.done);
                      return (
                        <Button
                          variant="secondary"
                          className="mt-2 w-full"
                          disabled={!left || !!hold.run}
                          onClick={() => startHold(it, g.items, holdS)}
                        >
                          <Hourglass /> {left ? `Spustit výdrž ${formatClock(holdS)}${sides ? " L → P" : ""}` : "Všechny série hotové"}
                          {left && sides && <span className="text-muted-foreground text-xs">({formatClock(stepsTotal(holdSteps(holdS, true)))})</span>}
                        </Button>
                      );
                    })()}

                    <div className="mt-2 grid grid-cols-[1.25rem_1fr_1fr_1fr_3rem] items-center gap-1.5 text-sm">
                      <span />
                      <span className="text-muted-foreground text-center text-xs">kg</span>
                      <span className="text-muted-foreground text-center text-xs">opak./s</span>
                      <span className="text-muted-foreground text-center text-xs">RIR</span>
                      <span />
                      {Array.from({ length: it.sets }, (_, i) => i + 1).map((n) => {
                        const st = sets[key(it.item_order, n)];
                        const input =
          "border-input bg-background/70 dark:bg-background/60 num h-11 w-full min-w-0 rounded-md border px-1 text-center text-base font-semibold outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:opacity-60";
                        return (
                          <div key={n} className="contents">
                            <span className="text-muted-foreground text-center tabular-nums">{n}</span>
                            <input
                              className={input}
                              inputMode="decimal"
                              placeholder={it.load && !planDefaults(it).loadKg ? it.load : "–"}
                              value={st.loadKg}
                              disabled={!!finished}
                              onChange={(e) => edit(it, n, "loadKg", e.target.value)}
                              onBlur={() => flush(it, n)}
                              aria-label={`Série ${n}: zátěž kg`}
                            />
                            <input
                              className={input}
                              inputMode="numeric"
                              placeholder={it.reps}
                              value={st.reps}
                              disabled={!!finished}
                              onChange={(e) => edit(it, n, "reps", e.target.value)}
                              onBlur={() => flush(it, n)}
                              aria-label={`Série ${n}: opakování`}
                            />
                            <input
                              className={input}
                              inputMode="decimal"
                              placeholder="–"
                              value={st.rir}
                              disabled={!!finished}
                              onChange={(e) => edit(it, n, "rir", e.target.value)}
                              onBlur={() => flush(it, n)}
                              aria-label={`Série ${n}: RIR`}
                            />
                            <button
                              type="button"
                              disabled={!!finished}
                              onClick={() => toggle(it, n, g.items)}
                              aria-pressed={st.done}
                              aria-label={`Série ${n} hotová`}
                              className={cn(
                                "flex h-11 items-center justify-center rounded-md border transition-colors",
                                st.done ? "bg-success text-background border-success" : "hover:bg-accent",
                              )}
                            >
                              <Check className={cn("size-5", st.done && "set-done")} strokeWidth={st.done ? 3 : 2} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ))}

      {hold.run ? <HoldTimerBar timer={hold} /> : <RestTimerBar timer={timer} />}

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? (view.exercises[detail]?.name_cs ?? detail) : ""}>
        {detail && view.exercises[detail] && <ExerciseDetail ex={view.exercises[detail]} exercises={view.exercises} />}
      </Sheet>

      <Sheet open={!!swapFor} onClose={() => setSwapFor(null)} title="Vyměnit cvik">
        {swapFor && (
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground text-sm">
              Seřazeno podle podobnosti stimulu. Výměna se uloží jen do dnešního záznamu, plán zůstane.
            </p>
            {swaps[swapFor.item_order] && (
              <Button
                variant="outline"
                onClick={() => {
                  setSwaps(({ [swapFor.item_order]: _, ...rest }) => (void _, rest));
                  setSwapFor(null);
                }}
              >
                Zpět na plán: {view.exercises[swapFor.exercise_id]?.name_cs ?? swapFor.exercise_id}
              </Button>
            )}
            {(view.alternatives[swapFor.exercise_id] ?? []).map((a) => (
              <button
                key={a.rank}
                type="button"
                onClick={() => {
                  setSwaps((prev) => ({ ...prev, [swapFor.item_order]: a.alt_exercise_id }));
                  setSwapFor(null);
                }}
                className={cn(
                  "hover:bg-accent rounded-lg border p-3 text-left",
                  swaps[swapFor.item_order] === a.alt_exercise_id && "border-primary",
                )}
              >
                <div className="flex items-center gap-2 font-medium">
                  <span className="bg-secondary flex size-6 shrink-0 items-center justify-center rounded-full text-xs">{a.rank}</span>
                  <span className="min-w-0 break-words">{a.name}</span>
                </div>
                <div className="text-muted-foreground mt-1 text-sm">
                  {[a.equipment, a.when].filter(Boolean).join(" · ")}
                </div>
              </button>
            ))}
          </div>
        )}
      </Sheet>

      <Sheet open={kneeOpen} onClose={() => setKneeOpen(false)} title="Varovné signály kolene">
        <div className="flex flex-col gap-3">
          <p className="text-sm">Zaškrtni, co právě cítíš. Jakýkoli z těchto signálů znamená konec dnešní jednotky.</p>
          {KNEE_STOP_SIGNALS.map((sig) => (
            <label key={sig.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={signals.includes(sig.id)}
                onChange={(e) => setSignals((prev) => (e.target.checked ? [...prev, sig.id] : prev.filter((x) => x !== sig.id)))}
              />
              {sig.label}
            </label>
          ))}
          <textarea
            className={`${TEXTAREA_CLASS} min-h-16`}
            placeholder="Poznámka (kdy a u jakého cviku)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
          />
          <Button variant="destructive" disabled={!signals.length || pending} onClick={() => finish(true)}>
            {pending ? "Ukládám…" : "Zastavit jednotku"}
          </Button>
          <p className="text-muted-foreground text-xs">
            Zapíše se, které signály se objevily. Další trénink nohou až po návratu k výchozímu stavu; při otoku, blokádě nebo
            povolení kontaktuj fyzioterapeuta.
          </p>
        </div>
      </Sheet>

      <Sheet open={finishOpen} onClose={() => setFinishOpen(false)} title="Dokončit jednotku">
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Hotovo {done} z {total} sérií.
          </p>
          <textarea
            className={`${TEXTAREA_CLASS} min-h-20`}
            placeholder="Poznámka k tréninku (nepovinná)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
          />
          <Button disabled={pending} onClick={() => finish(false)}>
            {pending ? "Ukládám…" : "Uložit a dokončit"}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
