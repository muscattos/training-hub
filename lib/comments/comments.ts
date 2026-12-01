/** Who wrote a comment: the signed-in owner or the coach through a share link. */
export type CommentAuthor = "owner" | "coach";

export type ActivityComment = {
  id: string;
  activity_id: string;
  author: CommentAuthor;
  body: string;
  created_at: string;
};

/** Result of the add-comment form; `sentAt` changes on every success so the form can reset. */
export type CommentState = { ok: boolean; error: string | null; sentAt: number };

export const COMMENT_MAX_LENGTH = 2000;
/** A share link may add at most this many comments per hour (stops a leaked link from spamming). */
export const COACH_COMMENTS_PER_HOUR = 30;

export const AUTHOR_LABEL: Record<CommentAuthor, string> = { owner: "Jakub", coach: "Trenér" };

export function isCommentAuthor(v: unknown): v is CommentAuthor {
  return v === "owner" || v === "coach";
}

/**
 * Validate the comment text from a form: trims, normalises line endings and
 * collapses runs of blank lines. Limits match the DB check constraint.
 */
export function parseCommentBody(value: FormDataEntryValue | null): { body: string } | { error: string } {
  if (typeof value !== "string") return { error: "Komentář je prázdný." };
  const body = value
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!body) return { error: "Komentář je prázdný." };
  if (body.length > COMMENT_MAX_LENGTH) return { error: `Komentář je moc dlouhý (max. ${COMMENT_MAX_LENGTH} znaků).` };
  return { body };
}

/** "1. 12. 10:23" in Prague time, with the year only when it differs from `now`. */
export function formatCommentTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const tz = "Europe/Prague";
  const year = (x: Date) => x.toLocaleDateString("en-US", { timeZone: tz, year: "numeric" });
  const date = d.toLocaleDateString("cs-CZ", {
    timeZone: tz,
    day: "numeric",
    month: "numeric",
    ...(year(d) !== year(now) ? { year: "numeric" } : {}),
  });
  const time = d.toLocaleTimeString("cs-CZ", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  return `${date} ${time}`;
}

/** "1 komentář", "2 komentáře", "5 komentářů". */
export function commentCountLabel(n: number): string {
  if (n === 1) return "1 komentář";
  if (n >= 2 && n <= 4) return `${n} komentáře`;
  return `${n} komentářů`;
}
