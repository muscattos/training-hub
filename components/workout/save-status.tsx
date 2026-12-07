"use client";

import { CloudOff, LoaderCircle } from "lucide-react";

/**
 * Tells the athlete when sets are not saved yet. Nothing while all is saved; a quiet "Ukládám…"
 * when a save takes long; an amber bar when there is no signal and saves are waiting.
 */
export function SaveStatus({ pending, waiting }: { pending: number; waiting: boolean }) {
  if (pending === 0) return null;
  if (!waiting) {
    return (
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs" role="status">
        <LoaderCircle className="size-3.5 animate-spin" /> Ukládám…
      </p>
    );
  }
  return (
    <div role="status" className="sticky top-2 z-20 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-sm">
      <CloudOff className="mt-0.5 size-4 shrink-0 text-amber-500" />
      <div>
        <p className="font-medium">Bez signálu: {pending === 1 ? "1 záznam čeká" : pending < 5 ? `${pending} záznamy čekají` : `${pending} záznamů čeká`} na uložení</p>
        <p className="text-muted-foreground text-xs">Klidně cvič dál. Uloží se samo, jakmile bude připojení. Aplikaci zatím nezavírej.</p>
      </div>
    </div>
  );
}
