import type { ReactNode } from "react";

/** Sticky "done / total sets" bar under the header; `children` are the mode's own buttons. */
export function WorkoutProgress({ done, total, children }: { done: number; total: number; children?: ReactNode }) {
  return (
    <div className="bg-background sticky top-[calc(57px+env(safe-area-inset-top))] z-10 -mx-4 flex items-center gap-2 border-b px-4 py-2">
      <div className="min-w-0 flex-1">
        <div className="bg-secondary h-1.5 overflow-hidden rounded-full">
          <div className="bg-primary h-full transition-[width] duration-200 ease-out" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
        <div className="text-muted-foreground mt-1 text-xs tabular-nums">
          {done}/{total} sérií
        </div>
      </div>
      {children}
    </div>
  );
}
