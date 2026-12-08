"use client";

import Link from "next/link";
import { tick } from "@/lib/workout/haptics";
import { TEXTAREA_CLASS } from "@/lib/design/fields";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, Hourglass } from "lucide-react";
import { finishRun, logRunSet, unlogRunSet } from "@/app/(owner)/(training)/sessions/run-actions";
import { LastTimeHint } from "@/components/workout/last-time-hint";
import { HoldTimerBar } from "@/components/workout/hold-timer-bar";
import { RestTimerBar } from "@/components/workout/rest-timer-bar";
import { useHoldTimer } from "@/components/workout/use-hold-timer";
import { holdSteps, parseHold, perSide } from "@/lib/workout/hold";
import { useRestTimer } from "@/components/workout/use-rest-timer";
import { useWakeLock } from "@/components/workout/use-wake-lock";
import { WorkoutProgress } from "@/components/workout/workout-progress";
import { Button } from "@/components/ui/button";
import { ExerciseView } from "@/components/exercises/exercise-view";
import { Sheet } from "@/components/programs/sheet";
import { useWorkoutDraft } from "@/components/workout/use-workout-draft";
import { SaveStatus } from "@/components/workout/save-status";
import { useSaveQueue } from "@/components/workout/use-save-queue";
import { formatClock, planDefaults } from "@/lib/programs/workout";
import { itemKey, labelItems } from "@/lib/sessions/model";
import type { RunContext } from "@/lib/sessions/run-db";
import { suggestLoad } from "@/lib/workout/progression";
import { cn } from "@/lib/utils";

type SetState = { done: boolean; loadKg: string; reps: string };
const k = (order: number, setNo: number) => `${order}-${setNo}`;
const str = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/**
 * Prefill order for each set: what is already logged today → load suggested from last time →
 * numbers written in the plan ("80 kg", "8-10" → 8).
 */
function initialSets(ctx: RunContext): Record<string, SetState> {
  const out: Record<string, SetState> = {};
  const logged = new Map((ctx.log?.sets ?? []).map((s) => [k(s.item_order, s.set_no), s]));
  ctx.items.forEach((it, i) => {
    const plan = planDefaults({ reps: it.reps, load: it.load });
    const suggestion = suggestLoad(it.reps, ctx.last[itemKey(it)]);
    for (let n = 1; n <= it.sets; n++) {
      const l = logged.get(k(i, n));
      out[k(i, n)] = l
        ? { done: true, loadKg: str(l.load_kg), reps: str(l.reps) }
        : { done: false, loadKg: str(plan.loadKg ?? suggestion?.load_kg), reps: str(plan.reps) };
    }
  });
  return out;
}

/** Workout mode for sessions from the editor: tick sets, see last time, rest timer, finish. */
export function SessionRun({ ctx, backHref }: { ctx: RunContext; backHref: string }) {
  const [logId, setLogId] = useState<string | null>(ctx.log?.id ?? null);
  const [finished, setFinished] = useState(!!ctx.log?.finished_at);
  const [sets, setSets] = useState(() => initialSets(ctx));
  const timer = useRestTimer();
  const hold = useHoldTimer();
  const [note, setNote] = useState(ctx.log?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const logIdRef = useRef(logId);
  const saves = useSaveQueue();
  useEffect(() => {
    logIdRef.current = logId;
  }, [logId]);

  const lines = useMemo(() => labelItems(ctx.items), [ctx.items]);
  const total = Object.keys(sets).length;
  const done = Object.values(sets).filter((s) => s.done).length;
  const target = { templateId: ctx.templateId, plannedId: ctx.plannedId };

  useWakeLock();
  useWorkoutDraft({ key: `th-draft:session:${ctx.plannedId ?? ctx.templateId}:${ctx.date}`, sets, setSets, note, setNote, finished });

  function save(i: number, setNo: number, s: SetState) {
    const it = ctx.items[i];
    const untick = () => setSets((p) => ({ ...p, [k(i, setNo)]: { ...p[k(i, setNo)], done: false } }));
    // Saves run one after another (two quick ticks can't both create a new workout log) and are
    // retried until they get through when there is no signal.
    void saves.enqueue(async () => {
      const res = await logRunSet({
        ...target,
        logId: logIdRef.current,
        itemOrder: i,
        setNo,
        exerciseKey: itemKey(it),
        reps: s.reps,
        loadKg: s.loadKg,
        loadText: s.loadKg === "" ? it.load : null,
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
  }

  function toggle(i: number, setNo: number) {
    const s = sets[k(i, setNo)];
    if (!s.done) {
      const next = { ...s, done: true };
      setSets((p) => ({ ...p, [k(i, setNo)]: next }));
      tick();
      save(i, setNo, next);
      // In a superset the rest comes after the last exercise of the round.
      const nextIsSameSuperset = ctx.items[i + 1]?.superset === true;
      const restS = nextIsSameSuperset ? 0 : (ctx.items[i].rest_s ?? 0);
      if (restS > 0) timer.start(restS, ctx.items[i].name);
    } else {
      setSets((p) => ({ ...p, [k(i, setNo)]: { ...s, done: false } }));
      saves.enqueue(
        async () => {
          if (!logIdRef.current) return;
          const r = await unlogRunSet(logIdRef.current, i, setNo);
          if (!r.ok) setError(`Nepodařilo se odškrtnout: ${r.error}`);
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

  /** Countdown for the next unchecked set of a timed line ("30 s"); the set is checked when it ends. */
  function startHold(i: number, seconds: number) {
    const it = ctx.items[i];
    const n = Array.from({ length: it.sets }, (_, x) => x + 1).find((no) => !sets[k(i, no)]?.done);
    if (!n) return;
    timer.stop();
    hold.start(holdSteps(seconds, perSide(null, it.reps)), `${it.name} · série ${n}`, () => {
      if (!setsRef.current[k(i, n)]?.done) toggleRef.current(i, n);
    });
  }

  // A ticked set that gets corrected is saved again shortly after typing stops (and at once on leaving the field).
  const pendingEdits = useRef<Record<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>>({});
  const flush = (i: number, n: number) => {
    const p = pendingEdits.current[k(i, n)];
    if (!p) return;
    clearTimeout(p.timer);
    delete pendingEdits.current[k(i, n)];
    p.run();
  };
  const edit = (i: number, n: number, field: "loadKg" | "reps", v: string) => {
    const key = k(i, n);
    const next = { ...sets[key], [field]: v };
    setSets((p) => ({ ...p, [key]: { ...p[key], [field]: v } }));
    if (!next.done) return;
    const prev = pendingEdits.current[key];
    if (prev) clearTimeout(prev.timer);
    const run = () => save(i, n, next);
    pendingEdits.current[key] = { run, timer: setTimeout(() => flush(i, n), 800) };
  };

  function finish() {
    void saves.enqueue(
      async () => {
        const res = await finishRun({ ...target, logId: logIdRef.current, note: note || null });
        if (!res.ok) return setError(`Uložení selhalo: ${res.error}`);
        logIdRef.current = res.logId;
        setLogId(res.logId);
        timer.stop();
        setFinished(true);
      },
      (e) => setError(`Uložení selhalo: ${e}`),
    );
  }

  const dateText = new Date(`${ctx.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link href={backHref} className="text-muted-foreground flex items-center gap-1 text-sm">
          <ChevronLeft className="size-4" /> Zpět na jednotku
        </Link>
        <h1 className="font-display text-2xl leading-tight font-semibold">{ctx.title}</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">{dateText}</p>
      </div>

      {finished ? (
        <div className="rounded-lg border p-4 text-sm">
          <p className="font-medium">Jednotka je zapsaná.</p>
          <p className="text-muted-foreground mt-1">
            Odcvičeno {done} z {total} sérií.
          </p>
        </div>
      ) : (
        <WorkoutProgress done={done} total={total} />
      )}

      <SaveStatus pending={saves.pending} waiting={saves.waiting} />
      {error && <p className="text-destructive text-sm">{error}</p>}

      {lines.map((it) => {
        const i = it.index;
        const input =
          "border-input bg-background/70 dark:bg-background/60 num h-11 w-full min-w-0 rounded-md border px-1 text-center text-base font-semibold outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:opacity-60";
        return (
          <section key={i} className={cn("bg-card rounded-lg border p-3", it.superset && "border-muted-foreground/50 -mt-2 border-dashed")}>
            <div className="flex items-start gap-2">
              <span className="bg-primary/15 text-primary flex h-7 min-w-9 items-center justify-center rounded-md px-1.5 text-sm font-semibold">{it.label}</span>
              {it.exercise_id && ctx.exercises[it.exercise_id] ? (
                <button
                  type="button"
                  onClick={() => setDetail(it.exercise_id)}
                  className="min-w-0 flex-1 pt-0.5 text-left font-medium break-words underline decoration-dotted underline-offset-4"
                >
                  {it.name}
                </button>
              ) : (
                <span className="min-w-0 flex-1 pt-0.5 font-medium break-words">{it.name}</span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="bg-secondary rounded-sm px-2 py-0.5 font-medium">
                {it.sets} × {it.reps}
              </span>
              {it.load && <span className="bg-secondary rounded-sm px-2 py-0.5">{it.load}</span>}
              {it.tempo && <span className="bg-secondary rounded-sm px-2 py-0.5">tempo {it.tempo}</span>}
              {it.rest_s ? <span className="bg-secondary rounded-sm px-2 py-0.5">pauza {formatClock(it.rest_s)}</span> : null}
            </div>
            {it.note && <p className="text-muted-foreground mt-1.5 text-sm">{it.note}</p>}
            <LastTimeHint last={ctx.last[itemKey(it)]} targetReps={it.reps} />
            {(() => {
              const holdS = parseHold(it.reps);
              if (!holdS || finished) return null;
              const left = Array.from({ length: it.sets }, (_, x) => x + 1).some((no) => !sets[k(i, no)]?.done);
              return (
                <Button variant="secondary" className="mt-2 w-full" disabled={!left || !!hold.run} onClick={() => startHold(i, holdS)}>
                  <Hourglass /> {left ? `Spustit výdrž ${formatClock(holdS)}${perSide(null, it.reps) ? " L → P" : ""}` : "Všechny série hotové"}
                </Button>
              );
            })()}

            <div className="mt-2 grid grid-cols-[1.25rem_1fr_1fr_3rem] items-center gap-1.5 text-sm">
              <span />
              <span className="text-muted-foreground text-center text-xs">kg</span>
              <span className="text-muted-foreground text-center text-xs">opak./s</span>
              <span />
              {Array.from({ length: it.sets }, (_, n) => n + 1).map((n) => {
                const st = sets[k(i, n)];
                return (
                  <div key={n} className="contents">
                    <span className="text-muted-foreground text-center tabular-nums">{n}</span>
                    <input
                      className={input}
                      inputMode="decimal"
                      placeholder={it.load ?? "–"}
                      value={st.loadKg}
                      disabled={finished}
                      onChange={(e) => edit(i, n, "loadKg", e.target.value)}
                      onBlur={() => flush(i, n)}
                      aria-label={`${it.name}, série ${n}: zátěž kg`}
                    />
                    <input
                      className={input}
                      inputMode="numeric"
                      placeholder={it.reps}
                      value={st.reps}
                      disabled={finished}
                      onChange={(e) => edit(i, n, "reps", e.target.value)}
                      onBlur={() => flush(i, n)}
                      aria-label={`${it.name}, série ${n}: opakování`}
                    />
                    <button
                      type="button"
                      disabled={finished}
                      onClick={() => toggle(i, n)}
                      aria-pressed={st.done}
                      aria-label={`${it.name}, série ${n} hotová`}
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
          </section>
        );
      })}

      {!finished && (
        <div className="flex flex-col gap-2">
          <textarea
            rows={2}
            className={TEXTAREA_CLASS}
            placeholder="Poznámka k tréninku (jak to šlo, co upravit příště)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button onClick={finish} disabled={saves.waiting}>
            {saves.waiting ? "Čeká na signál…" : "Dokončit a zapsat"}
          </Button>
        </div>
      )}

      {hold.run ? <HoldTimerBar timer={hold} /> : <RestTimerBar timer={timer} />}

      <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail ? (ctx.exercises[detail]?.name ?? "") : ""}>
        {detail && ctx.exercises[detail] && <ExerciseView exercise={ctx.exercises[detail]} hideTitle />}
      </Sheet>
    </div>
  );
}
