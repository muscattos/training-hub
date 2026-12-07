"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { applyDraft, makeDraft, parseDraft } from "@/lib/workout/draft";

type DraftableSet = { done: boolean; loadKg: string; reps: string; rir?: string };

/**
 * Keeps what is typed during a workout in localStorage on every change and brings it back when the
 * page opens again (after opening an exercise, a reload, or the phone killing the tab).
 * Cleared once the workout is finished.
 */
export function useWorkoutDraft<S extends DraftableSet>(opts: {
  key: string;
  sets: Record<string, S>;
  setSets: Dispatch<SetStateAction<Record<string, S>>>;
  note?: string;
  setNote?: Dispatch<SetStateAction<string>>;
  finished: boolean;
}) {
  const { key, sets, setSets, note = "", setNote, finished } = opts;
  const restored = useRef<string | null>(null);

  // Restore once per workout. Runs after hydration, so server and client render the same first.
  useEffect(() => {
    if (restored.current === key) return;
    restored.current = key;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return; // private mode or storage blocked: nothing to restore
    }
    const draft = parseDraft(raw, Date.now());
    if (!draft) return;
    setSets((prev) => applyDraft(prev, draft));
    if (draft.note && setNote) setNote((n) => n || draft.note);
  }, [key, setSets, setNote]);

  // Save on every change (a few hundred bytes, cheap), so even an instant navigation keeps it.
  useEffect(() => {
    if (restored.current !== key) return;
    try {
      if (finished) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(makeDraft(sets, note, Date.now())));
    } catch {
      // storage full or blocked: the ticked sets are still saved on the server
    }
  }, [key, sets, note, finished]);
}
