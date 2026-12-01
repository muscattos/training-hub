import { Activity, BatteryCharging, Gauge, HeartPulse, Moon, Wind, type LucideIcon } from "lucide-react";
import { hrvStatusLabel, secondsToHm, type WatchDay } from "@/lib/checkin/watch";

const PHASES = [
  { key: "sleep_deep_s", label: "hluboký", color: "oklch(0.55 0.15 265)" },
  { key: "sleep_light_s", label: "lehký", color: "oklch(0.7 0.11 245)" },
  { key: "sleep_rem_s", label: "REM", color: "oklch(0.72 0.15 320)" },
  { key: "sleep_awake_s", label: "bdělý", color: "oklch(0.8 0.1 80)" },
] as const;

const fmt = (n: number, digits = 0) => n.toLocaleString("cs-CZ", { maximumFractionDigits: digits });

function Tile({ icon: Icon, label, value, sub }: { icon: LucideIcon; label: string; value: string; sub?: string | null }) {
  return (
    <div className="bg-background/40 flex min-w-0 flex-col gap-0.5 rounded-xl border px-3 py-2">
      <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </span>
      <span className="truncate text-lg font-semibold tabular-nums">{value}</span>
      {sub && <span className="text-muted-foreground truncate text-xs">{sub}</span>}
    </div>
  );
}

/** Night and morning numbers from the watch for one day (read-only). */
export function WatchStrip({ watch }: { watch: WatchDay }) {
  const w = watch;
  const phases = PHASES.map((p) => ({ ...p, s: w[p.key] ?? 0 })).filter((p) => p.s > 0);
  const phaseTotal = phases.reduce((a, p) => a + p.s, 0);
  const bedtime =
    w.sleep_start && w.sleep_end
      ? [w.sleep_start, w.sleep_end]
          .map((t) => new Date(t).toLocaleTimeString("cs-CZ", { timeZone: "Europe/Prague", hour: "numeric", minute: "2-digit" }))
          .join("–")
      : null;

  return (
    <section className="bg-card flex flex-col gap-3 rounded-2xl border p-4 sm:px-5" aria-label="Data z hodinek">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Z hodinek</h2>
        <span className="text-muted-foreground text-xs">Garmin, noc před tímto ránem</span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {w.sleep_s ? (
          <Tile
            icon={Moon}
            label="Spánek"
            value={`${secondsToHm(w.sleep_s)} h`}
            sub={[w.sleep_score ? `skóre ${w.sleep_score}` : null, bedtime].filter(Boolean).join(" · ") || null}
          />
        ) : null}
        {w.resting_hr ? <Tile icon={HeartPulse} label="Klidový tep" value={`${w.resting_hr} bpm`} /> : null}
        {w.hrv_ms ? (
          <Tile
            icon={Activity}
            label="HRV v noci"
            value={`${fmt(w.hrv_ms)} ms`}
            sub={[w.hrv_weekly_ms ? `týden ${fmt(w.hrv_weekly_ms)}` : null, hrvStatusLabel(w.hrv_status)].filter(Boolean).join(" · ") || null}
          />
        ) : null}
        {w.body_battery != null ? (
          <Tile
            icon={BatteryCharging}
            label="Body Battery"
            value={`${w.body_battery}`}
            sub={w.body_battery_charged != null ? `+${w.body_battery_charged} nabito` : "maximum dne"}
          />
        ) : null}
        {w.stress != null ? <Tile icon={Gauge} label="Stres (průměr)" value={`${w.stress}`} sub="0–100" /> : null}
        {w.respiration_avg ? <Tile icon={Wind} label="Dech ve spánku" value={`${fmt(w.respiration_avg, 1)}/min`} /> : null}
      </div>

      {phaseTotal > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label="Fáze spánku">
            {phases.map((p) => (
              <span key={p.key} style={{ width: `${(p.s / phaseTotal) * 100}%`, background: p.color }} />
            ))}
          </div>
          <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {phases.map((p) => (
              <span key={p.key} className="flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: p.color }} />
                {p.label} {secondsToHm(p.s)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
