"use client";

import { useState } from "react";
import Link from "next/link";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import { cn } from "@/lib/utils";

type WeekVolume = { week: string; byCategory: Record<string, number>; total: number };

function hours(s: number) {
  return `${(s / 3600).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} h`;
}
function dayShort(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });
}
function addDays(d: string, n: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

/**
 * Stacked weekly hours by sport. Hover (or tap) a week for the breakdown, click it to open
 * that week in the calendar, click a legend item to hide or show a sport.
 */
export function VolumeChart({ volumes, calendarHref }: { volumes: WeekVolume[]; calendarHref: string }) {
  const categories = [...new Set(volumes.flatMap((v) => Object.keys(v.byCategory)))];
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState<number | null>(null);
  const shownTotal = (v: WeekVolume) => categories.reduce((a, c) => a + (hidden.has(c) ? 0 : (v.byCategory[c] ?? 0)), 0);
  const max = Math.max(1, ...volumes.map(shownTotal));
  const focus = active ?? volumes.length - 1;
  const fv = volumes[focus];

  const toggle = (c: string) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(c)) n.delete(c);
      else if (categories.length - n.size > 1) n.add(c);
      return n;
    });

  return (
    <div className="flex flex-col gap-3">
      {/* breakdown of the hovered week (or this week) */}
      <div className="flex min-h-10 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold tabular-nums">{hours(shownTotal(fv))}</span>
        <span className="text-muted-foreground text-xs">
          {active === null ? "tento týden" : `${dayShort(fv.week)} – ${dayShort(addDays(fv.week, 6))}`}
        </span>
        {categories
          .filter((c) => !hidden.has(c) && fv.byCategory[c])
          .map((c) => (
            <span key={c} className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
              <span className="size-2 rounded-full" style={{ background: categoryColor(c) }} />
              {categoryLabel(c)} {hours(fv.byCategory[c])}
            </span>
          ))}
      </div>

      <div className="flex h-40 items-end gap-1" onMouseLeave={() => setActive(null)}>
        {volumes.map((v, i) => {
          const total = shownTotal(v);
          return (
            <Link
              key={v.week}
              href={`${calendarHref}?date=${v.week}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              aria-label={`Týden od ${dayShort(v.week)}: ${hours(total)}, otevřít v kalendáři`}
              className={cn(
                "group flex h-full flex-1 flex-col justify-end rounded-sm transition-opacity",
                active !== null && active !== i && "opacity-45",
              )}
            >
              <div className="flex flex-col justify-end gap-0.5 overflow-hidden rounded-t-[4px]" style={{ height: `${(total / max) * 100}%` }}>
                {categories.map((c) =>
                  !hidden.has(c) && v.byCategory[c] ? (
                    <div key={c} style={{ flexGrow: v.byCategory[c], background: categoryColor(c) }} className="min-h-0.5" />
                  ) : null,
                )}
              </div>
              {total === 0 && <div className="bg-muted h-0.5 rounded-full" />}
            </Link>
          );
        })}
      </div>
      <div className="text-muted-foreground flex justify-between text-xs">
        <span>{dayShort(volumes[0].week)}</span>
        <span>Klikem na týden ho otevřeš v kalendáři</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => {
          const on = !hidden.has(c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              className={cn(
                "flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-xs transition-colors",
                on ? "bg-secondary" : "text-muted-foreground opacity-60 hover:opacity-100",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: on ? categoryColor(c) : "transparent", border: `1.5px solid ${categoryColor(c)}` }} />
              {categoryLabel(c)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
