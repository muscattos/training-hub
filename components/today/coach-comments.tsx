import Link from "next/link";
import { Section } from "@/components/layout/section";
import { formatCommentTime } from "@/lib/comments/comments";
import type { RecentComment } from "@/lib/comments/queries";

/** The coach's newest comments, each linking to the training it is about. Hidden when there are none. */
export function CoachComments({ comments }: { comments: RecentComment[] }) {
  if (!comments.length) return null;
  return (
    <Section title="Od trenéra">
      <ul className="flex flex-col gap-1">
        {comments.map((c) => (
          <li key={c.id}>
            <Link
              href={`/activity/${c.activity_id}#komentare`}
              className="border-info/30 bg-info/[0.07] hover:bg-info/[0.12] block rounded-md border px-3 py-2.5 transition-colors duration-150"
            >
              <p className="line-clamp-3 text-sm">{c.body}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {c.activity_name ?? "Trénink"} · {formatCommentTime(c.created_at)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
