"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronLeft, History, Minus, Plus, Timer, TrendingUp } from "lucide-react";
import { finishRun, logRunSet, unlogRunSet } from "@/app/(owner)/(training)/sessions/run-actions";
import { beep } from "@/components/programs/workout-mode";
import { Button } from "@/components/ui/button";
import { formatClock, nudgeRest, planDefaults } from "@/lib/programs/workout";
import { labelItems } from "@/lib/sessions/model";
import { lastTimeText, suggestLoad } from "@/lib/sessions/run";
import { itemKey, type RunContext } from "@/lib/sessions/run-db";
import { cn } from "@/lib/utils";

type SetState = { done: boolean; loadKg: string; reps: string };
const k = (order: number, setNo: number) => `${order}-${setNo}`;
/** A rest that ends `seconds` from now (wall clock, so it survives a locked phone). */
function restFrom(seconds: number, label: string) {
  const startedAt = Date.now();
  return { startedAt, endAt: startedAt + seconds * 1000, label };
}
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
  const [rest, setRest] = useState<{ endAt: number; label: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [note, setNote] = useState(ctx.log?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const logIdRef = useRef(logId);
  const queue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    logIdRef.current = logId;
  }, [logId]);

  const lines = useMemo(() => labelItems(ctx.items), [ctx.items]);
  const total = Object.keys(sets).length;
  const done = Object.values(sets).filter((s) => s.done).length;
  const target = { templateId: ctx.templateId, plannedId: ctx.plannedId };

  // Keep the screen on while training (where the browser supports it).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  // Rest countdown by wall-clock end time, so it is right even after the phone was locked.
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= rest.endAt) {
        beep();
        setRest(null);
      }
    }, 250);
    return () => clearInterval(t);
  }, [rest]);

  function save(i: number, setNo: number, s: SetState) {
    const it = ctx.items[i];
    // Saves run one after another, so two quick ticks can't both create a new workout log.
    const run = queue.current.then(async () => {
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
        setSets((p) => ({ ...p, [k(i, setNo)]: { ...p[k(i, setNo)], done: false } }));
      }
    });
    queue.current = run.catch(() => {});
    start(() => run);
  }

  function toggle(i: number, setNo: number) {
    const s = sets[k(i, setNo)];
    if (!s.done) {
      const next = { ...s, done: true };
      setSets((p) => ({ ...p, [k(i, setNo)]: next }));
      save(i, setNo, next);
      // In a superset the rest comes after the last exercise of the round.
      const nextIsSameSuperset = ctx.items[i + 1]?.superset === true;
      const restS = nextIsSameSuperset ? 0 : (ctx.items[i].rest_s ?? 0);
      if (restS > 0) {
        const r = restFrom(restS, ctx.items[i].name);
        setNow(r.startedAt);
        setRest(r);
      }
    } else {
      setSets((p) => ({ ...p, [k(i, setNo)]: { ...s, done: false } }));
      if (logIdRef.current)
        start(async () => {
          const r = await unlogRunSet(logIdRef.current!, i, setNo);
          if (!r.ok) setError(`Nepodařilo se odškrtnout: ${r.error}`);
        });
    }
  }

  const edit = (i: number, n: number, field: "loadKg" | "reps", v: string) => setSets((p) => ({ ...p, [k(i, n)]: { ...p[k(i, n)], [field]: v } }));

  function finish() {
    const run = queue.current.then(async () => {
      const res = await finishRun({ ...target, logId: logIdRef.current, note: note || null });
      if (!res.ok) return setError(`Uložení selhalo: ${res.error}`);
      logIdRef.current = res.logId;
      setLogId(res.logId);
      setRest(null);
      setFinished(true);
    });
    queue.current = run.catch(() => {});
    start(() => run);
  }

  const restLeft = rest ? Math.max(0, (rest.endAt - now) / 1000) : 0;
  const dateText = new Date(`${ctx.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link href={backHref} className="text-muted-foreground flex items-center gap-1 text-sm">
          <ChevronLeft className="size-4" /> Zpět na jednotku
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{ctx.title}</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">{dateText}</p>
      </div>

      {finished ? (
        <div className="rounded-xl border p-4 text-sm">
          <p className="font-medium">Jednotka je zapsaná.</p>
          <p className="text-muted-foreground mt-1">
            Odcvičeno {done} z {total} sérií.
          </p>
        </div>
      ) : (
        <div className="bg-background/90 sticky top-[57px] z-10 -mx-4 flex items-center gap-2 border-b px-4 py-2 backdrop-blur">
          <div className="min-w-0 flex-1">
            <div className="bg-secondary h-1.5 overflow-hidden rounded-full">
              <div className="bg-primary h-full transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
            <div className="text-muted-foreground mt-1 text-xs tabular-nums">
              {done}/{total} sérií
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-destructive text-sm">{error}</p>}

      {lines.map((it) => {
        const i = it.index;
        const last = ctx.last[itemKey(it)];
        const suggestion = suggestLoad(it.reps, last);
        const input = "h-10 w-full min-w-0 rounded-md border bg-transparent px-1 text-center text-base tabular-nums disabled:opacity-60";
        return (
          <section key={i} className={cn("bg-card rounded-2xl border p-3", it.superset && "border-l-primary/60 -mt-2 border-l-4")}>
            <div className="flex items-start gap-2">
              <span className="bg-primary/15 text-primary flex h-7 min-w-9 items-center justify-center rounded-md px-1.5 text-sm font-semibold">{it.label}</span>
              {it.exercise_id ? (
                <Link href={`/exercises/${it.exercise_id}`} className="min-w-0 flex-1 pt-0.5 font-medium break-words">
                  {it.name}
                </Link>
              ) : (
                <span className="min-w-0 flex-1 pt-0.5 font-medium break-words">{it.name}</span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="bg-secondary rounded-full px-2 py-0.5 font-medium">
                {it.sets} × {it.reps}
              </span>
              {it.load && <span className="bg-secondary rounded-full px-2 py-0.5">{it.load}</span>}
              {it.tempo && <span className="bg-secondary rounded-full px-2 py-0.5">tempo {it.tempo}</span>}
              {it.rest_s ? <span className="bg-secondary rounded-full px-2 py-0.5">pauza {formatClock(it.rest_s)}</span> : null}
            </div>
            {it.note && <p className="text-muted-foreground mt-1.5 text-sm">{it.note}</p>}
            {last && (
              <p className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-xs">
                <History className="size-3.5" /> Minule ({new Date(`${last.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" })}): {lastTimeText(last)}
                {suggestion?.up && (
                  <span className="text-primary flex items-center gap-0.5 font-medium">
                    <TrendingUp className="size-3.5" /> zkus {String(suggestion.load_kg).replace(".", ",")} kg
                  </span>
                )}
              </p>
            )}

            <div className="mt-2 grid grid-cols-[1.25rem_1fr_1fr_2.75rem] items-center gap-1.5 text-sm">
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
                      onBlur={() => st.done && save(i, n, st)}
                      aria-label={`${it.name}, série ${n}: zátěž kg`}
                    />
                    <input
                      className={input}
                      inputMode="numeric"
                      placeholder={it.reps}
                      value={st.reps}
                      disabled={finished}
                      onChange={(e) => edit(i, n, "reps", e.target.value)}
                      onBlur={() => st.done && save(i, n, st)}
                      aria-label={`${it.name}, série ${n}: opakování`}
                    />
                    <button
                      type="button"
                      disabled={finished}
                      onClick={() => toggle(i, n)}
                      aria-pressed={st.done}
                      aria-label={`${it.name}, série ${n} hotová`}
                      className={cn(
                        "flex h-10 items-center justify-center rounded-md border transition-colors",
                        st.done ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent",
                      )}
                    >
                      <Check className="size-5" />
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
            className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
            placeholder="Poznámka k tréninku (jak to šlo, co upravit příště)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button onClick={finish}>Dokončit a zapsat</Button>
        </div>
      )}

      {rest && (
        <div className="bg-card fixed inset-x-3 bottom-20 z-30 mx-auto flex max-w-xl items-center gap-2 rounded-2xl border p-3 shadow-lg sm:bottom-4" role="timer">
          <Timer className="text-primary size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-2xl font-semibold tabular-nums">{formatClock(restLeft)}</div>
            <div className="text-muted-foreground truncate text-xs">Pauza po: {rest.label}</div>
          </div>
          <Button variant="outline" size="icon" aria-label="O 15 s méně" onClick={() => setRest({ ...rest, endAt: Date.now() + nudgeRest(restLeft, -15) * 1000 })}>
            <Minus />
          </Button>
          <Button variant="outline" size="icon" aria-label="O 15 s více" onClick={() => setRest({ ...rest, endAt: Date.now() + nudgeRest(restLeft, 15) * 1000 })}>
            <Plus />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setRest(null)}>
            Přeskočit
          </Button>
        </div>
      )}
    </div>
  );
}
