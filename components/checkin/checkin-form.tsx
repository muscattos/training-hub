"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Battery, Brain, ChevronDown, Flame, Moon, Trash2, X, Zap, type LucideIcon } from "lucide-react";
import { deleteCheckin, saveCheckin, type CheckinActionState } from "@/app/(owner)/(today)/checkin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { defaultTissue, regionLabel, splitRegion, TISSUE_LABEL, TISSUES, type Tissue } from "@/lib/checkin/body";
import { goodnessColor, painWord, SCALE_TEXT } from "@/lib/checkin/labels";
import {
  computeReadiness,
  goodness,
  LEVEL_COLOR,
  LEVEL_LABEL,
  readinessLevel,
  SCALES,
  type CheckinValues,
  type Pain,
  type ScaleKey,
} from "@/lib/checkin/score";
import { watchPrefill, type WatchDay } from "@/lib/checkin/watch";
import { cn } from "@/lib/utils";
import { BodyFigure } from "./body-map";
import type { View } from "./body-paths";
import { MoodPicker } from "./mood-picker";

const ICONS: Record<Exclude<ScaleKey, "mood">, LucideIcon> = {
  sleep_quality: Moon,
  fatigue: Battery,
  soreness: Flame,
  stress: Brain,
  motivation: Zap,
};
const SLIDERS: Exclude<ScaleKey, "mood">[] = ["sleep_quality", "fatigue", "soreness", "stress", "motivation"];
const HIGHER_IS_BETTER = Object.fromEntries(SCALES.map((s) => [s.key, s.higherIsBetter])) as Record<ScaleKey, boolean>;

export const NEUTRAL: CheckinValues = {
  sleep_quality: 3,
  fatigue: 3,
  soreness: 3,
  stress: 3,
  mood: 3,
  motivation: 3,
  sleep_hours: null,
  resting_hr: null,
  weight_kg: null,
  pains: [],
  note: null,
};

const numText = (v: number | null) => (v == null ? "" : String(v).replace(".", ","));

export function CheckinForm({
  date,
  initial,
  rhrBaseline,
  hints,
  watch = null,
}: {
  date: string;
  initial: CheckinValues | null;
  rhrBaseline: number | null;
  /** Last known values, shown as placeholders */
  hints: { weight_kg: number | null; resting_hr: number | null };
  /** Health data from the watch for this day; pre-fills a new check-in. */
  watch?: WatchDay | null;
}) {
  const router = useRouter();
  const start = initial ?? NEUTRAL;
  // Only a new check-in is pre-filled; a saved one shows what was saved.
  const fromWatch = initial ? null : watchPrefill(watch);
  const [scales, setScales] = useState<Record<ScaleKey, number>>({
    sleep_quality: fromWatch?.sleep_quality ?? start.sleep_quality,
    fatigue: start.fatigue,
    soreness: start.soreness,
    stress: start.stress,
    mood: start.mood,
    motivation: start.motivation,
  });
  const [pains, setPains] = useState<Map<string, Pain>>(() => new Map(start.pains.map((p) => [p.region, p])));
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<View>("front");
  const [sleepHours, setSleepHours] = useState(fromWatch?.sleep_hours || numText(start.sleep_hours));
  const [rhr, setRhr] = useState(fromWatch?.resting_hr || numText(start.resting_hr));
  const [weight, setWeight] = useState(fromWatch?.weight_kg || numText(start.weight_kg));
  const [note, setNote] = useState(start.note ?? "");
  const [moreOpen, setMoreOpen] = useState(Boolean(start.sleep_hours ?? start.resting_hr ?? start.weight_kg ?? start.note));
  const [state, action, pending] = useActionState<CheckinActionState, FormData>(saveCheckin, null);
  const [deleting, setDeleting] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [state, router]);

  // Live preview of the score while sliding (same function the server uses).
  const preview = useMemo(() => {
    const hours = Number(sleepHours.replace(",", ".").replace(/^(\d+):(\d\d)$/, (_, h, m) => String(Number(h) + Number(m) / 60)));
    const restHr = Number(rhr);
    return computeReadiness(
      {
        ...NEUTRAL,
        ...scales,
        sleep_hours: sleepHours && Number.isFinite(hours) ? hours : null,
        resting_hr: rhr && Number.isFinite(restHr) ? restHr : null,
        pains: [...pains.values()],
      },
      rhrBaseline,
      watch,
    );
  }, [scales, pains, sleepHours, rhr, rhrBaseline, watch]);
  const level = readinessLevel(preview.score);

  const selectRegion = (key: string) => {
    if (!pains.has(key)) {
      setPains((m) => new Map(m).set(key, { region: key, tissue: defaultTissue(key), intensity: 3 }));
    }
    setActive(key);
    requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  const updatePain = (key: string, patch: Partial<Pain>) =>
    setPains((m) => {
      const p = m.get(key);
      return p ? new Map(m).set(key, { ...p, ...patch }) : m;
    });
  const removePain = (key: string) => {
    setPains((m) => {
      const next = new Map(m);
      next.delete(key);
      return next;
    });
    setActive(null);
  };
  const openRegion = (key: string) => {
    const part = splitRegion(key)?.part;
    if (part && !part.views.includes(view)) setView(part.views[0]);
    setActive(key);
  };

  const activePain = active ? pains.get(active) : undefined;
  const painList = useMemo(() => [...pains.values()], [pains]);

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="date" value={date} />
      {Object.entries(scales).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input type="hidden" name="pains" value={JSON.stringify(painList)} />

      {/* 1) How do you feel */}
      <section className="bg-card flex flex-col gap-5 rounded-2xl border p-4 sm:p-5">
        {SLIDERS.map((key) => (
          <ScaleSlider key={key} scale={key} value={scales[key]} onChange={(v) => setScales((s) => ({ ...s, [key]: v }))} />
        ))}
        <MoodPicker value={scales.mood} onChange={(v) => setScales((s) => ({ ...s, mood: v }))} />
      </section>

      {/* 2) Body map */}
      <section className="bg-card flex flex-col gap-3 rounded-2xl border p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Co tě bolí?</h2>
            <p className="text-muted-foreground text-xs">Klepni na místo na postavě. Nic nebolí? Tuhle část přeskoč.</p>
          </div>
          <div className="bg-muted flex shrink-0 rounded-full p-0.5 text-xs font-medium lg:hidden" role="tablist">
            {(["front", "back"] as const).map((v) => {
              const count = painList.filter((p) => splitRegion(p.region)?.part.views.includes(v)).length;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    "rounded-full px-3 py-1.5 transition-colors",
                    view === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {v === "front" ? "Zepředu" : "Zezadu"}
                  {count > 0 && <span className="text-primary ml-1">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(16rem,1.2fr)]">
          {(["front", "back"] as const).map((v) => (
            <div key={v} className={cn("mx-auto w-full max-w-[15rem] lg:block", view === v ? "block" : "hidden")}>
              <BodyFigure view={v} pains={painList} active={active} onSelect={selectRegion} />
              <p className="text-muted-foreground mt-1 hidden text-center text-xs lg:block">{v === "front" ? "Zepředu" : "Zezadu"}</p>
            </div>
          ))}

          <div ref={editorRef} className="flex flex-col gap-3">
            {activePain ? (
              <PainEditor
                pain={activePain}
                onChange={(patch) => updatePain(activePain.region, patch)}
                onRemove={() => removePain(activePain.region)}
                onDone={() => setActive(null)}
              />
            ) : painList.length === 0 ? (
              <p className="text-muted-foreground hidden rounded-xl border border-dashed p-4 text-sm lg:block">
                Vybrané místo se obarví zeleně a tady nastavíš, jestli jde o sval, šlachu, kloub nebo kost, jak moc to bolí a
                případně krátkou poznámku.
              </p>
            ) : null}
            {painList.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {painList.map((p) => (
                  <li key={p.region}>
                    <button
                      type="button"
                      onClick={() => openRegion(p.region)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                        active === p.region ? "border-primary bg-primary/10" : "hover:bg-accent",
                      )}
                    >
                      <span className="th-pain-dot" style={{ "--pain": `${40 + p.intensity * 6}%` } as React.CSSProperties} />
                      {regionLabel(p.region)}
                      <span className="text-muted-foreground">
                        {TISSUE_LABEL[p.tissue].toLowerCase()} · {p.intensity}/10
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 3) Optional numbers */}
      <section className="bg-card rounded-2xl border">
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className="flex w-full items-center justify-between gap-2 p-4 text-left sm:px-5"
        >
          <span>
            <span className="font-semibold">Další údaje</span>
            <span className="text-muted-foreground block text-xs">
              {fromWatch && (fromWatch.sleep_hours || fromWatch.resting_hr || fromWatch.weight_kg)
                ? `Z hodinek: ${[
                    fromWatch.sleep_hours && `spánek ${fromWatch.sleep_hours} h`,
                    fromWatch.resting_hr && `tep ${fromWatch.resting_hr}`,
                    fromWatch.weight_kg && `${fromWatch.weight_kg} kg`,
                  ]
                    .filter(Boolean)
                    .join(", ")}. Můžeš přepsat.`
                : "Hodiny spánku, klidový tep, váha, poznámka (nepovinné)"}
            </span>
          </span>
          <ChevronDown className={cn("text-muted-foreground size-5 transition-transform", moreOpen && "rotate-180")} />
        </button>
        <div className={cn("grid gap-3 px-4 pb-4 sm:px-5", !moreOpen && "hidden")}>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Spánek (h)" htmlFor="sleep_hours">
              <Input
                id="sleep_hours"
                name="sleep_hours"
                inputMode="decimal"
                placeholder="7:30"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
              />
            </Field>
            <Field label="Klidový tep" htmlFor="resting_hr">
              <Input
                id="resting_hr"
                name="resting_hr"
                inputMode="numeric"
                placeholder={hints.resting_hr ? String(hints.resting_hr) : "bpm"}
                value={rhr}
                onChange={(e) => setRhr(e.target.value)}
              />
            </Field>
            <Field label="Váha (kg)" htmlFor="weight_kg">
              <Input
                id="weight_kg"
                name="weight_kg"
                inputMode="decimal"
                placeholder={hints.weight_kg ? numText(hints.weight_kg) : "kg"}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Poznámka" htmlFor="note">
            <textarea
              id="note"
              name="note"
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Cokoli k dnešku (nemoc, cesta, zkouška…)"
              className="border-input bg-background placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
            />
          </Field>
        </div>
        {/* collapsed fields are only hidden (display: none), so they are still submitted */}
      </section>

      {state && !state.ok && (
        <ul className="text-destructive text-sm">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {/* Sticky save bar with the live score, above the phone tab bar */}
      <div className="bg-background/90 sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 -mx-1 flex items-center gap-3 rounded-2xl border p-2 pl-3 shadow-lg backdrop-blur-lg sm:bottom-4">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums"
            style={{ background: `color-mix(in oklch, ${LEVEL_COLOR[level]} 22%, transparent)`, color: LEVEL_COLOR[level] }}
          >
            {preview.score}
          </span>
          <span className="min-w-0 text-xs leading-tight">
            <span className="block font-semibold">{LEVEL_LABEL[level]}</span>
            <span className="text-muted-foreground">připravenost</span>
          </span>
        </div>
        {initial && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Smazat check-in"
            title="Smazat check-in"
            disabled={deleting}
            onClick={async () => {
              if (!window.confirm("Smazat check-in pro tento den?")) return;
              setDeleting(true);
              await deleteCheckin(date);
              setDeleting(false);
              router.refresh();
            }}
          >
            <Trash2 />
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending} className="rounded-xl">
          {pending ? "Ukládám…" : initial ? "Uložit změny" : "Uložit"}
        </Button>
      </div>
      {state?.ok && <p className="text-primary -mt-2 text-center text-sm">Uloženo ✓</p>}
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-muted-foreground text-xs">
        {label}
      </Label>
      {children}
    </div>
  );
}

/** 1–5 slider: drag or tap a step. Colour follows how good the answer is. */
function ScaleSlider({ scale, value, onChange }: { scale: Exclude<ScaleKey, "mood">; value: number; onChange: (v: number) => void }) {
  const text = SCALE_TEXT[scale];
  const Icon = ICONS[scale];
  const hib = HIGHER_IS_BETTER[scale];
  const color = goodnessColor(goodness(value, hib));
  const from = goodnessColor(hib ? 0 : 1);
  const to = goodnessColor(hib ? 1 : 0);
  const id = `scale-${scale}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
          <Icon className="text-muted-foreground size-4" />
          {text.label}
        </label>
        <span className="text-sm font-semibold transition-colors" style={{ color }}>
          {text.answers[value - 1]}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={text.answers[value - 1]}
        className="th-range"
        style={
          {
            "--from": from,
            "--to": to,
            "--thumb": color,
            "--fill": `${((value - 1) / 4) * 100}%`,
          } as React.CSSProperties
        }
      />
      <div className="text-muted-foreground flex justify-between px-0.5 text-[10px]">
        <span>{text.answers[0]}</span>
        <span>{text.answers[4]}</span>
      </div>
    </div>
  );
}

function PainEditor({
  pain,
  onChange,
  onRemove,
  onDone,
}: {
  pain: Pain;
  onChange: (patch: Partial<Pain>) => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  return (
    <div className="bg-background/50 border-primary/40 animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{regionLabel(pain.region)}</h3>
        <button type="button" onClick={onDone} className="text-muted-foreground hover:text-foreground -m-1 p-1" aria-label="Zavřít">
          <X className="size-4" />
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">Co bolí</span>
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Typ tkáně">
          {TISSUES.map((t: Tissue) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={pain.tissue === t}
              onClick={() => onChange({ tissue: t })}
              className={cn(
                "rounded-lg border px-2 py-2 text-sm font-medium transition-colors",
                pain.tissue === t ? "th-pain-chip border-transparent" : "hover:bg-accent",
              )}
            >
              {TISSUE_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="pain-intensity" className="text-muted-foreground text-xs">
            Intenzita
          </label>
          <span className="text-sm font-semibold tabular-nums" style={{ color: goodnessColor(1 - (pain.intensity - 1) / 9) }}>
            {pain.intensity}/10 · {painWord(pain.intensity)}
          </span>
        </div>
        <input
          id="pain-intensity"
          type="range"
          min={1}
          max={10}
          step={1}
          value={pain.intensity}
          onChange={(e) => onChange({ intensity: Number(e.target.value) })}
          className="th-range"
          style={
            {
              "--from": goodnessColor(1),
              "--to": goodnessColor(0),
              "--thumb": goodnessColor(1 - (pain.intensity - 1) / 9),
              "--fill": `${((pain.intensity - 1) / 9) * 100}%`,
            } as React.CSSProperties
          }
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="pain-note" className="text-muted-foreground text-xs">
          Komentář (nepovinný)
        </label>
        <Input
          id="pain-note"
          maxLength={300}
          value={pain.note ?? ""}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="např. po intervalech, při došlapu"
        />
      </div>

      <div className="flex justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-destructive">
          <Trash2 /> Odebrat
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onDone}>
          Hotovo
        </Button>
      </div>
    </div>
  );
}
