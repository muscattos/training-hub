"use client";

import { useCallback, useRef, useState } from "react";
import { Sheet } from "@/components/programs/sheet";
import { explainKey, type Explanation } from "@/lib/programs/glossary";

type Shown = { title: string; text?: Explanation; html?: string };

/**
 * Tap-to-explain for the program document. Any element with `data-explain` opens a sheet:
 * "ex:<id>" and "gate:<id>" show the matching card already on the page (exercise library, gates),
 * other keys ("reps:…", "load:…", "tempo:…") show a plain-language explanation from the glossary.
 * Without JavaScript the links still jump to the card on the page.
 */
export function ExplainLayer({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const body = useRef<HTMLDivElement>(null);

  const open = useCallback((key: string) => {
    const [kind, ...rest] = key.split(":");
    const id = rest.join(":");
    if (kind === "ex" || kind === "gate") {
      const el = document.getElementById(kind === "ex" ? `cvik-${id}` : `brana-${id}`);
      if (!el) return false;
      const clone = el.cloneNode(true) as HTMLElement;
      const title = clone.querySelector("[data-explain-title]")?.getAttribute("data-explain-title") ?? id;
      clone.querySelector("[data-explain-title]")?.remove();
      clone.removeAttribute("id");
      clone.className = "text-sm";
      setShown({ title, html: clone.outerHTML });
      return true;
    }
    const text = explainKey(key);
    if (!text) return false;
    setShown({ title: text.title, text });
    return true;
  }, []);

  const onClick = (e: React.MouseEvent) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-explain]");
    if (target && open(target.dataset.explain!)) e.preventDefault();
  };

  // Links inside an opened exercise card (alternatives, easier/harder variant) switch the sheet.
  const onSheetClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#cvik-"]');
    if (a && open(`ex:${a.getAttribute("href")!.slice(6)}`)) {
      e.preventDefault();
      body.current?.closest("dialog")?.scrollTo({ top: 0 });
    }
  };

  return (
    <div onClick={onClick}>
      {children}
      <Sheet open={!!shown} onClose={() => setShown(null)} title={shown?.title ?? ""}>
        <div ref={body} onClick={onSheetClick}>
          {shown?.html && <div dangerouslySetInnerHTML={{ __html: shown.html }} />}
          {shown?.text && (
            <div className="flex flex-col gap-2 text-sm">
              {shown.text.body.filter(Boolean).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
        </div>
      </Sheet>
    </div>
  );
}
