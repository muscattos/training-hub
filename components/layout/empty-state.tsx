import type { ReactNode } from "react";

/** Nothing here yet: what is missing in one line, and (as children) the one next action. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center text-sm">
      <p className="text-foreground font-semibold">{title}</p>
      {children}
    </div>
  );
}
