"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { importFit } from "@/app/(owner)/(performance)/activities/actions";
import { fitPath } from "@/lib/activities/streams-file";
import { cn } from "@/lib/utils";

type Item = {
  key: string;
  name: string;
  state: "waiting" | "uploading" | "processing" | "imported" | "duplicate" | "error";
  message?: string;
  activityId?: string;
};

const STATE_LABEL: Record<Item["state"], string> = {
  waiting: "Čeká",
  uploading: "Nahrávám…",
  processing: "Zpracovávám…",
  imported: "Nahráno",
  duplicate: "Už existuje",
  error: "Chyba",
};

/**
 * Drag & drop upload of FIT files. Files go straight from the browser to Supabase
 * Storage (Vercel functions accept max ~4.5 MB per request), then a server action
 * decodes each one.
 */
export function FitUpload() {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (key: string, patch: Partial<Item>) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const handleFiles = useCallback(async (files: File[]) => {
    const fits = files.filter((f) => f.name.toLowerCase().endsWith(".fit"));
    if (fits.length === 0) return;
    const batch = fits.map((f) => ({ file: f, key: crypto.randomUUID() }));
    setItems((prev) => [...batch.map(({ file, key }) => ({ key, name: file.name, state: "waiting" as const })), ...prev]);
    setBusy(true);

    const supabase = createClient();
    // Files go to the user's own folder (Storage only allows that); the server checks it again.
    const userId = (await supabase.auth.getSession()).data.session?.user.id;
    // One at a time: keeps the free tier happy and the progress readable.
    for (const { file, key } of batch) {
      const activityId = crypto.randomUUID();
      update(key, { state: "uploading" });
      if (!userId) {
        update(key, { state: "error", message: "Nejsi přihlášený, obnov stránku." });
        continue;
      }
      const { error } = await supabase.storage
        .from("fit")
        .upload(fitPath(userId, activityId), file, { contentType: "application/octet-stream", upsert: false });
      if (error) {
        update(key, { state: "error", message: error.message });
        continue;
      }
      update(key, { state: "processing" });
      try {
        const res = await importFit(activityId, file.name);
        if (res.status === "error") update(key, { state: "error", message: res.message });
        else update(key, { state: res.status, activityId: res.activityId, message: res.title });
      } catch {
        update(key, { state: "error", message: "Server neodpověděl." });
      }
    }
    setBusy(false);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(Array.from(e.dataTransfer.files));
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-6 text-center text-sm transition-colors",
          dragging ? "border-primary bg-accent" : "hover:bg-accent/50",
        )}
      >
        <p className="font-medium">Přetáhni sem FIT soubory, nebo klikni a vyber je</p>
        <p className="text-muted-foreground text-xs">
          Garmin Connect → aktivita → ⚙ → Export Original. Můžeš nahrát víc souborů najednou.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".fit,.FIT"
          multiple
          hidden
          onChange={(e) => {
            void handleFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="divide-y rounded-lg border text-sm">
          {items.map((it) => (
            <li key={it.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="truncate font-mono text-xs">{it.name}</span>
              <span
                className={cn(
                  "text-xs",
                  it.state === "error" && "text-destructive",
                  it.state === "imported" && "text-green-600 dark:text-green-400",
                  it.state === "duplicate" && "text-muted-foreground",
                )}
              >
                {it.activityId ? (
                  <Link href={`/activity/${it.activityId}`} className="underline underline-offset-2">
                    {STATE_LABEL[it.state]}
                    {it.message ? `: ${it.message}` : ""}
                  </Link>
                ) : (
                  <>
                    {STATE_LABEL[it.state]}
                    {it.message ? `: ${it.message}` : ""}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {busy && <p className="text-muted-foreground text-xs">Nezavírej stránku, dokud se vše nezpracuje.</p>}
    </div>
  );
}
