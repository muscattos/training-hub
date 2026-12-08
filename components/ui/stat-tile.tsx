import type { LucideIcon } from "lucide-react";
import { splitUnit } from "@/lib/design/units";
import { cn } from "@/lib/utils";

/**
 * Instrument readout: caps label, big tabular number, the unit set smaller beside it.
 * `accent` colours the icon only (identity), never the number (text stays in text inks).
 */
export function StatTile({
  label,
  value,
  icon: Icon,
  hint,
  accent,
  size = "md",
  className,
}: {
  label: string;
  value: string;
  icon?: LucideIcon;
  hint?: string;
  accent?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { number, unit } = splitUnit(value);
  return (
    <div className={cn("bg-card/60 relative min-w-0 rounded-md border px-3 py-2.5", className)} title={hint}>
      <div className="flex items-center gap-1.5">
        {Icon && (
          <Icon
            className="text-muted-foreground size-3.5 shrink-0"
            style={accent ? { color: accent } : undefined}
            aria-hidden
          />
        )}
        <span className="label-caps truncate">{label}</span>
      </div>
      <div
        className={cn(
          "font-display num mt-1 leading-none font-semibold whitespace-nowrap",
          size === "sm" && "text-xl",
          size === "md" && "text-[1.75rem]",
          size === "lg" && "text-[2.5rem]",
        )}
      >
        {number}
        {unit && (
          <span className={cn("text-muted-foreground ml-1 font-medium", size === "lg" ? "text-lg" : "text-sm")}>{unit}</span>
        )}
      </div>
      {hint && <div className="text-muted-foreground mt-1.5 text-xs leading-snug">{hint}</div>}
    </div>
  );
}
