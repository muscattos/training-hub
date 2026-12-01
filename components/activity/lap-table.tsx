"use client";

import { useOptionalExplorer } from "@/components/activity/explorer-context";
import { cn } from "@/lib/utils";

export type LapRowData = { key: number; start: number | null; end: number | null; cells: string[] };

/** Lap table; with streams available a click selects the lap on the map and in the charts. */
export function LapTable({ headers, rows }: { headers: string[]; rows: LapRowData[] }) {
  const explorer = useOptionalExplorer();
  const range = explorer?.range ?? null;
  const isActive = (r: LapRowData) =>
    range != null && r.start != null && r.end != null && Math.abs(range[0] - r.start) < 1.5 && Math.abs(range[1] - r.end) < 1.5;

  return (
    <table className="w-full text-sm whitespace-nowrap tabular-nums">
      <thead className="text-muted-foreground text-left text-xs">
        <tr>
          {headers.map((h, i) => (
            <th key={h} className={cn("py-1 pr-3 font-medium", i > 0 && "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const clickable = explorer != null && explorer.t.length > 0 && r.start != null && r.end != null && r.end > r.start;
          const active = isActive(r);
          const select = () => {
            if (!clickable) return;
            explorer.setRange(active ? null : [r.start!, r.end!]);
            document.getElementById("trasa")?.scrollIntoView({ behavior: "smooth", block: "start" });
          };
          return (
            <tr
              key={r.key}
              onClick={select}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), select())}
              tabIndex={clickable ? 0 : undefined}
              aria-selected={active}
              className={cn(
                "border-t transition-colors",
                clickable && "hover:bg-muted/60 cursor-pointer",
                active && "bg-primary/10 hover:bg-primary/15",
              )}
            >
              {r.cells.map((c, i) => (
                <td
                  key={i}
                  className={cn("py-1.5 pr-3", i > 0 && "text-right", i === 0 && "border-l-2 pl-2", i === 0 && (active ? "border-primary" : "border-transparent"))}
                >
                  {c}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
