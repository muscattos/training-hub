"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { ActivityList } from "@/components/activity/activity-list";
import { EmptyState } from "@/components/layout/empty-state";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { ActivityListRow } from "@/lib/activities/queries";
import { activityTotals, filterActivities, type ActivitySort } from "@/lib/activities/filter";
import { activityCategory, categoryColor, categoryLabel } from "@/lib/calendar/category";
import { formatDistance, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

const PERIODS: { value: number; label: string }[] = [
  { value: 0, label: "Vše" },
  { value: 7, label: "7 dní" },
  { value: 30, label: "30 dní" },
  { value: 90, label: "90 dní" },
];
const SORTS: { value: ActivitySort; label: string }[] = [
  { value: "newest", label: "Nejnovější" },
  { value: "longest", label: "Nejdelší" },
  { value: "farthest", label: "Nejdál" },
];

/** Activity list with search, sport chips, period and sort; everything runs in the browser. */
export function ActivityBrowser({ activities }: { activities: ActivityListRow[] }) {
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [days, setDays] = useState(0);
  const [sort, setSort] = useState<ActivitySort>("newest");

  // sports present in the data, most frequent first
  const available = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of activities) {
      const c = activityCategory(a);
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [activities]);

  const shown = useMemo(
    () => filterActivities(activities, { query, categories, days: days || null, sort }),
    [activities, query, categories, days, sort],
  );
  const totals = activityTotals(shown);
  const filtered = query !== "" || categories.length > 0 || days !== 0;

  const toggle = (c: string) => setCategories((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));
  const reset = () => {
    setQuery("");
    setCategories([]);
    setDays(0);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat podle názvu nebo sportu"
            aria-label="Hledat aktivity"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented value={days} options={PERIODS} onChange={setDays} label="Období" />
          <Segmented value={sort} options={SORTS} onChange={setSort} label="Řazení" />
        </div>
      </div>

      {available.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {available.map(([c, n]) => {
            const on = categories.includes(c);
            const color = categoryColor(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggle(c)}
                aria-pressed={on}
                className={cn(
                  "flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                  on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
                style={on ? { borderColor: color, background: `color-mix(in oklch, ${color} 18%, transparent)` } : undefined}
              >
                <span className="size-2 rounded-full" style={{ background: color }} />
                {categoryLabel(c)}
                <span className="opacity-60 tabular-nums">{n}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>
          <strong className="text-foreground">{totals.count}</strong> {totals.count === 1 ? "aktivita" : totals.count >= 2 && totals.count <= 4 ? "aktivity" : "aktivit"}
        </span>
        <span>
          <strong className="text-foreground">{formatDuration(totals.seconds)}</strong> celkem
        </span>
        {totals.meters > 0 && (
          <span>
            <strong className="text-foreground">{formatDistance(totals.meters)}</strong>
          </span>
        )}
        {filtered && (
          <button type="button" onClick={reset} className="hover:text-foreground ml-auto flex items-center gap-1 transition-colors">
            <X className="size-3.5" /> Zrušit filtry
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState title="Nic nenalezeno">Zkus jiný filtr nebo hledaný text.</EmptyState>
      ) : (
        <ActivityList activities={shown} />
      )}
    </div>
  );
}
