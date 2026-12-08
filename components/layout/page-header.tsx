import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Top of every page: condensed title, one muted context line, actions on the right (they wrap under the
 * title on phones). One shape everywhere so pages read as one instrument, not a set of demos.
 */
export function PageHeader({
  title,
  meta,
  actions,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="page-title">{title}</h1>
        {meta && <p className="text-muted-foreground text-sm first-letter:uppercase">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
