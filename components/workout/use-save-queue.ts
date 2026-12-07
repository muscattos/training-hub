"use client";

import { useEffect, useState } from "react";
import { createSaveQueue, type QueueState } from "@/lib/workout/save-queue";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const onlineAgain = () => new Promise<void>((r) => window.addEventListener("online", () => r(), { once: true }));
const isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine);

/**
 * Save queue for a workout screen (see lib/workout/save-queue.ts): jobs run in order and a save
 * that doesn't get through is retried until there is signal again. While something is unsaved,
 * closing or reloading the page asks first.
 */
export function useSaveQueue() {
  const [state, setState] = useState<QueueState>({ pending: 0, waiting: false, lastError: null });
  // One queue per screen; setState is stable, so the queue can report to it for its whole life.
  const [queue] = useState(() => createSaveQueue({ sleep, onlineAgain, isOnline }, setState));

  useEffect(() => {
    if (state.pending === 0) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state.pending]);

  return { enqueue: queue.enqueue, ...state };
}
