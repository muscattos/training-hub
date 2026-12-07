/**
 * Saving during a workout must survive a gym without signal. A save is a job that calls a server
 * action. Jobs run one after another (two quick ticks must not create two workout logs). When a job
 * throws (no network, server unreachable) it stays first in line and is tried again: after a growing
 * pause, or at once when the browser reports it is back online. Offline it waits as long as it takes;
 * online it gives up after a few tries (a real server error would otherwise loop forever).
 *
 * A job that reaches the server and gets a refusal ({ ok: false }) does not throw: it handles that
 * itself, exactly as before. The queue only deals with "the request didn't get through".
 */

export type QueueState = { pending: number; waiting: boolean; lastError: string | null };

export type QueueDeps = {
  sleep: (ms: number) => Promise<void>;
  /** Resolves when the browser goes online again (never, if there is no such signal). */
  onlineAgain: () => Promise<void>;
  isOnline: () => boolean;
};

export const MAX_ONLINE_ATTEMPTS = 5;

/** 1 s, 2 s, 4 s, … capped at 30 s. */
export function retryDelay(attempt: number): number {
  return Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));
}

export function createSaveQueue(deps: QueueDeps, onChange: (s: QueueState) => void) {
  let tail: Promise<void> = Promise.resolve();
  const state: QueueState = { pending: 0, waiting: false, lastError: null };
  const emit = () => onChange({ ...state });

  /**
   * Adds a job. Resolves true when it ran, false when it was given up (then `onGiveUp` was called).
   */
  function enqueue(job: () => Promise<void>, onGiveUp?: (error: string) => void): Promise<boolean> {
    state.pending++;
    emit();
    const run = tail.then(async () => {
      let onlineFailures = 0;
      for (let attempt = 0; ; attempt++) {
        try {
          await job();
          state.waiting = false;
          state.lastError = null;
          return true;
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          state.lastError = message;
          if (deps.isOnline()) onlineFailures++;
          if (onlineFailures >= MAX_ONLINE_ATTEMPTS) {
            state.waiting = false;
            onGiveUp?.(message);
            return false;
          }
          state.waiting = true;
          emit();
          await Promise.race([deps.sleep(retryDelay(attempt)), deps.onlineAgain()]);
        }
      }
    });
    const settled = run.finally(() => {
      state.pending--;
      emit();
    });
    tail = settled.then(
      () => undefined,
      () => undefined,
    );
    return settled;
  }

  return { enqueue, state: () => ({ ...state }) };
}
