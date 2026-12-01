import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Big-number tile with an icon, used for key metrics. `accent` paints the icon in a custom colour. */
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
  return (
    <div
      className={cn(
        "group bg-card/60 hover:bg-accent/40 relative overflow-hidden rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md",
        className,
      )}
      title={hint}
    >
      <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
        {Icon && <Icon className="text-primary size-3.5 shrink-0" style={accent ? { color: accent } : undefined} />}
        <span className="truncate">{label}</span>
      </div>
      <div
        className={cn(
          "mt-1 font-semibold tracking-tight tabular-nums",
          size === "sm" && "text-base",
          size === "md" && "text-xl",
          size === "lg" && "text-3xl",
        )}
      >
        {value}
      </div>
      {hint && <div className="text-muted-foreground mt-0.5 text-[11px] leading-tight">{hint}</div>}
    </div>
  );
}
