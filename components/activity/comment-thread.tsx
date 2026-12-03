"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  COMMENT_MAX_LENGTH,
  formatCommentTime,
  type ActivityComment,
  type CommentAuthor,
  type CommentState,
} from "@/lib/comments/comments";
import { cn } from "@/lib/utils";

/**
 * Small chat under an activity. The viewer's own messages sit on the right.
 * The author is never chosen in the UI: the server decides it from where the
 * comment was sent (signed-in owner vs. share link).
 */
export function CommentThread({
  comments,
  viewer,
  athleteName,
  addAction,
  deleteAction,
}: {
  comments: ActivityComment[];
  viewer: CommentAuthor;
  /** Whose training this is: the label of "owner" comments. */
  athleteName: string;
  addAction: (prev: CommentState, form: FormData) => Promise<CommentState>;
  /** Only the owner can delete. */
  deleteAction?: (commentId: string) => Promise<{ error: string | null }>;
}) {
  const label: Record<CommentAuthor, string> = { owner: athleteName, coach: "Trenér" };
  const [state, action, pending] = useActionState(addAction, { ok: false, error: null, sentAt: 0 });
  const [text, setText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Clear the box after a successful send (state adjusted during render, no effect needed)
  const [clearedAt, setClearedAt] = useState(0);
  if (state.sentAt !== clearedAt) {
    setClearedAt(state.sentAt);
    setText("");
  }

  // Keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [comments.length]);

  function onDelete(id: string) {
    if (!deleteAction) return;
    startDelete(async () => {
      const res = await deleteAction(id);
      setDeleteError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {comments.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Zatím žádné komentáře. {viewer === "coach" ? `Napiš, co si o tréninku myslíš (${athleteName} to uvidí).` : "Napiš poznámku pro trenéra."}
        </p>
      ) : (
        <div ref={listRef} className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
          {comments.map((c) => {
            const mine = c.author === viewer;
            return (
              <div key={c.id} className={cn("group flex max-w-[85%] flex-col gap-0.5", mine ? "items-end self-end" : "items-start")}>
                <div className="text-muted-foreground flex items-center gap-1.5 px-1 text-xs">
                  <span className={cn("font-semibold", c.author === "coach" ? "text-sky-500" : "text-primary")}>
                    {label[c.author]}
                  </span>
                  <span>{formatCommentTime(c.created_at)}</span>
                  {deleteAction && (
                    <button
                      type="button"
                      onClick={() => onDelete(c.id)}
                      disabled={deleting}
                      className="hover:text-destructive opacity-60 transition-opacity group-hover:opacity-100 disabled:opacity-30"
                      aria-label="Smazat komentář"
                      title="Smazat komentář"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
                <div
                  className={cn(
                    "rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap",
                    // colour follows the author, side follows the viewer
                    c.author === "owner" ? "bg-primary text-primary-foreground" : "bg-sky-500/15 border border-sky-500/30",
                    mine ? "rounded-br-sm" : "rounded-bl-sm",
                  )}
                >
                  {c.body}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form ref={formRef} action={action} className="flex items-end gap-2">
        <textarea
          name="body"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter makes a new line
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (text.trim() && !pending) formRef.current?.requestSubmit();
            }
          }}
          rows={2}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder={`Píšeš jako ${label[viewer]}…`}
          aria-label="Nový komentář"
          className="placeholder:text-muted-foreground border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-10 flex-1 resize-y rounded-xl border bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-[3px] md:text-sm"
        />
        <Button type="submit" size="icon" disabled={pending || !text.trim()} aria-label="Odeslat komentář" title="Odeslat">
          <Send />
        </Button>
      </form>
      {(state.error || deleteError) && <p className="text-destructive text-sm">{state.error ?? deleteError}</p>}
      <p className="text-muted-foreground text-xs">
        Enter odešle, Shift+Enter nový řádek.
        {viewer === "coach" ? ` Komentáře uvidí ${athleteName}, smazat je může jen ${athleteName}.` : " Trenér vidí a píše komentáře přes sdílený odkaz."}
      </p>
    </div>
  );
}
