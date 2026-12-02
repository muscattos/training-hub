"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeftRight, Check, ChevronLeft, Info, Minus, Plus, ShieldAlert, Timer, X } from "lucide-react";
import { finishWorkout, logSet, unlogSet } from "@/app/(owner)/programs/[id]/session/[sid]/actions";
import { Button } from "@/components/ui/button";
import type { SessionView } from "@/lib/programs/session-db";
import { KIND_LABELS } from "@/lib/programs/summary";
import type { Exercise } from "@/lib/programs/types";
import {
  BLOCK_LABELS,
  KNEE_STOP_SIGNALS,
  formatClock,
  gateBlocked,
  groupItems,
  nudgeRest,
  planDefaults,
  type WorkoutItem,
} from "@/lib/programs/workout";
import { cn } from "@/lib/utils";

const EVIDENCE_TONE: Record<string, string> = {
  Silné: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  Střední: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  Slabé: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  Praxe: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-300",
  Experimentální: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400",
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

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.26);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    /* no audio */
  }
  navigator.vibrate?.([250, 120, 250]);
}

/** Bottom sheet on phones, centred dialog on larger screens (native <dialog>, no dependency). */
function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="bg-card text-card-foreground backdrop:bg-black/60 m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-2xl border p-0 sm:m-auto sm:max-w-lg sm:rounded-2xl"
    >
      <div className="bg-card sticky top-0 flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 className="min-w-0 font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Zavřít">
          <X />
        </Button>
      </div>
      <div className="px-4 py-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        {children}
      </div>
    </dialog>
  );
}

function ExerciseDetail({ ex, exercises }: { ex: Exercise; exercises: Record<string, Exercise> }) {
  const section = (label: string, text: string | null) =>
    text ? (
      <div>
        <div className="text-muted-foreground mb-0.5 text-xs font-medium tracking-wide uppercase">{label}</div>
        <p className="text-sm whitespace-pre-line">{text}</p>
      </div>
    ) : null;
  const steps = ex.execution?.split("|").map((s) => s.trim()).filter(Boolean) ?? [];
  const ref = (id: string | null) => (id ? (exercises[id]?.name_cs ?? id) : null);
  return (
    <div className="flex flex-col gap-3">
      {ex.name_en && <p className="text-muted-foreground -mt-2 text-sm">{ex.name_en}</p>}
      {ex.equipment && <p className="text-sm">Vybavení: {ex.equipment}</p>}
      {section("Co to je", ex.what)}
      {section("K čemu", ex.purpose)}
      {section("Nastavení", ex.setup)}
      {steps.length > 0 && (
        <div>
          <div className="text-muted-foreground mb-0.5 text-xs font-medium tracking-wide uppercase">Provedení</div>
          <ol className="list-decimal pl-5 text-sm">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {section("Na co myslet", ex.cues)}
      {section("Časté chyby", ex.common_errors)}
      {ex.knee_notes && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
          <div className="mb-0.5 text-xs font-medium tracking-wide text-amber-600 uppercase dark:text-amber-400">Koleno</div>
          <p className="text-sm">{ex.knee_notes}</p>
        </div>
      )}
      {(ex.regression_id || ex.progression_id) && (
        <p className="text-sm">
          {ex.regression_id && <>Lehčí varianta: {ref(ex.regression_id)}. </>}
          {ex.progression_id && <>Těžší varianta: {ref(ex.progression_id)}.</>}
        </p>
      )}
      {ex.video_url && (
        <a href={ex.video_url} target="_blank" rel="noreferrer" className="text-primary text-sm underline">
          Video
        </a>
      )}
      {ex.sources && <p className="text-muted-foreground text-xs">Zdroje: {ex.sources}</p>}
    </div>
  );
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
  const [rest, setRest] = useState<{ endAt: number; label: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [detail, setDetail] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<WorkoutItem | null>(null);
  const [kneeOpen, setKneeOpen] = useState(false);
  const [signals, setSignals] = useState<string[]>([]);
  const [finishOpen, setFinishOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const logIdRef = useRef(logId);
  logIdRef.current = logId;

  const blocks = useMemo(() => groupItems(view.items), [view.items]);
  const blocked = gateBlocked(view.session.gate_required, view.achievedGates);
  const total = Object.keys(sets).length;
  const done = Object.values(sets).filter((s) => s.done).length;

  // Keep the screen on while training (where the browser supports it).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  // Rest countdown. Uses wall-clock end time, so it stays right after the phone was locked.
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

  const actualId = useCallback((it: WorkoutItem) => swaps[it.item_order] ?? it.exercise_id, [swaps]);

  const saveSet = useCallback(
    (it: WorkoutItem, setNo: number, s: SetState) => {
      startTransition(async () => {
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
          setLogId(res.logId);
          setError(null);
        } else {
          setError(`Sérii se nepodařilo uložit: ${res.error}`);
          setSets((prev) => ({ ...prev, [key(it.item_order, setNo)]: { ...prev[key(it.item_order, setNo)], done: false } }));
        }
      });
    },
    [swaps, view.programId, view.versionId, view.session.session_id],
  );

  function toggle(it: WorkoutItem, setNo: number, groupItems: WorkoutItem[]) {
    const k = key(it.item_order, setNo);
    const s = sets[k];
    if (!s.done) {
      const next = { ...s, done: true };
      setSets((prev) => ({ ...prev, [k]: next }));
      saveSet(it, setNo, next);
      // In a superset the pause comes after the last exercise of the round.
      const last = groupItems.at(-1)!;
      const restS = it.item_order === last.item_order ? (it.rest_s ?? 0) : 0;
      if (restS > 0) {
        setNow(Date.now());
        setRest({ endAt: Date.now() + restS * 1000, label: view.exercises[actualId(it)]?.name_cs ?? it.exercise_id });
      }
    } else {
      setSets((prev) => ({ ...prev, [k]: { ...s, done: false } }));
      if (logIdRef.current)
        startTransition(async () => {
          const res = await unlogSet(logIdRef.current!, it.item_order, setNo);
          if (!res.ok) setError(`Nepodařilo se odškrtnout: ${res.error}`);
        });
    }
  }

  function edit(it: WorkoutItem, setNo: number, field: "loadKg" | "reps" | "rir", value: string) {
    setSets((prev) => ({ ...prev, [key(it.item_order, setNo)]: { ...prev[key(it.item_order, setNo)], [field]: value } }));
  }

  function finish(stop: boolean) {
    startTransition(async () => {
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
      setRest(null);
      setKneeOpen(false);
      setFinishOpen(false);
      setFinished(stop ? "Zastaveno kvůli varovným signálům kolene." : "Jednotka je zapsaná.");
    });
  }

  const s = view.session;
  const dateText = new Date(`${s.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" });
  const restLeft = rest ? Math.max(0, (rest.endAt - now) / 1000) : 0;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link href="/programs" className="text-muted-foreground flex items-center gap-1 text-sm">
          <ChevronLeft className="size-4" /> Programy
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{s.title}</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">
          {dateText} · {KIND_LABELS[s.kind] ?? s.kind}
          {s.duration_min ? ` · ${s.duration_min} min` : ""}
          {view.week ? ` · týden ${view.week.week_no}` : ""}
          {view.phase ? ` · ${view.phase.name}` : ""}
        </p>
        {s.notes && <p className="text-sm">{s.notes}</p>}
      </div>

      {blocked && (
        <div className="flex gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-amber-500" />
          <div>
            <strong>Jednotka vyžaduje bránu {s.gate_required}, která ještě není splněná.</strong>
            {view.gate?.criteria && <p className="mt-1">Kritéria: {view.gate.criteria}</p>}
            <p className="mt-1">Odcvič ji jen po dohodě s fyzioterapeutem, jinak zvol regresi.</p>
          </div>
        </div>
      )}

      {finished ? (
        <div className="rounded-xl border p-4 text-sm">
          <p className="font-medium">{finished}</p>
          <p className="text-muted-foreground mt-1">
            Zapsáno {done} z {total} sérií.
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
          <Button variant="outline" size="sm" className="border-red-500/50 text-red-600 dark:text-red-400" onClick={() => setKneeOpen(true)}>
            <ShieldAlert /> Koleno
          </Button>
          <Button size="sm" onClick={() => setFinishOpen(true)}>
            Dokončit
          </Button>
        </div>
      )}

      {error && <p className="text-destructive text-sm">{error}</p>}

      {blocks.map((b, bi) => (
        <section key={bi} className="flex flex-col gap-2">
          <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">{BLOCK_LABELS[b.block] ?? b.block}</h2>
          {b.groups.map((g, gi) => (
            <div
              key={gi}
              className={cn("flex flex-col gap-2", g.superset && "border-primary/60 relative rounded-2xl border-l-4 pl-2")}
            >
              {g.superset && <div className="text-primary text-xs font-semibold">Supersérie {g.superset}</div>}
              {g.items.map((it) => {
                const exId = actualId(it);
                const ex = view.exercises[exId];
                const swapped = exId !== it.exercise_id;
                return (
                  <div key={it.item_order} className="bg-card rounded-2xl border p-3">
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
                      <span className="bg-secondary rounded-full px-2 py-0.5 font-medium">
                        {it.sets} × {it.reps}
                        {it.side === "each" && !/strana/i.test(it.reps) ? " / strana" : it.side === "left" ? " levá" : it.side === "right" ? " pravá" : ""}
                      </span>
                      {it.load && <span className="bg-secondary rounded-full px-2 py-0.5">{it.load}</span>}
                      {it.tempo && <span className="bg-secondary rounded-full px-2 py-0.5">tempo {it.tempo}</span>}
                      {it.rest_s ? <span className="bg-secondary rounded-full px-2 py-0.5">pauza {formatClock(it.rest_s)}</span> : null}
                      {it.evidence && (
                        <span className={cn("rounded-full px-2 py-0.5", EVIDENCE_TONE[it.evidence] ?? "bg-secondary")}>{it.evidence}</span>
                      )}
                    </div>
                    {it.note && <p className="text-muted-foreground mt-1.5 text-sm">{it.note}</p>}

                    <div className="mt-2 grid grid-cols-[1.25rem_1fr_1fr_1fr_2.75rem] items-center gap-1.5 text-sm">
                      <span />
                      <span className="text-muted-foreground text-center text-xs">kg</span>
                      <span className="text-muted-foreground text-center text-xs">opak./s</span>
                      <span className="text-muted-foreground text-center text-xs">RIR</span>
                      <span />
                      {Array.from({ length: it.sets }, (_, i) => i + 1).map((n) => {
                        const st = sets[key(it.item_order, n)];
                        const input = "h-10 w-full min-w-0 rounded-md border bg-transparent px-1 text-center text-base tabular-nums disabled:opacity-60";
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
                              onBlur={() => st.done && saveSet(it, n, st)}
                              aria-label={`Série ${n}: zátěž kg`}
                            />
                            <input
                              className={input}
                              inputMode="numeric"
                              placeholder={it.reps}
                              value={st.reps}
                              disabled={!!finished}
                              onChange={(e) => edit(it, n, "reps", e.target.value)}
                              onBlur={() => st.done && saveSet(it, n, st)}
                              aria-label={`Série ${n}: opakování`}
                            />
                            <input
                              className={input}
                              inputMode="decimal"
                              placeholder="–"
                              value={st.rir}
                              disabled={!!finished}
                              onChange={(e) => edit(it, n, "rir", e.target.value)}
                              onBlur={() => st.done && saveSet(it, n, st)}
                              aria-label={`Série ${n}: RIR`}
                            />
                            <button
                              type="button"
                              disabled={!!finished}
                              onClick={() => toggle(it, n, g.items)}
                              aria-pressed={st.done}
                              aria-label={`Série ${n} hotová`}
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
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ))}

      {rest && (
        <div
          className="bg-card fixed inset-x-3 bottom-20 z-30 mx-auto flex max-w-xl items-center gap-2 rounded-2xl border p-3 shadow-lg sm:bottom-4"
          role="timer"
        >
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
                  "hover:bg-accent rounded-xl border p-3 text-left",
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
            <label key={sig.id} className="flex items-center gap-3 rounded-xl border p-3 text-sm">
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
            className="min-h-16 rounded-md border bg-transparent p-2 text-base"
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
            className="min-h-20 rounded-md border bg-transparent p-2 text-base"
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
