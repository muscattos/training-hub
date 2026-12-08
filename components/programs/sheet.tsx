"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Bottom sheet on phones, centred dialog on larger screens (native <dialog>, no dependency). */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      onClick={(e) => e.target === ref.current && onClose()}
      className="bg-card text-card-foreground backdrop:bg-black/60 m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-lg border p-0 sm:m-auto sm:max-w-lg sm:rounded-lg"
    >
      <div className="bg-card sticky top-0 flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 id={titleId} className="font-display min-w-0 text-lg font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Zavřít">
          <X />
        </Button>
      </div>
      <div className="px-4 py-4" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        {children}
      </div>
    </dialog>
  );
}
