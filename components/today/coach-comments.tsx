import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCommentTime } from "@/lib/comments/comments";
import type { RecentComment } from "@/lib/comments/queries";

/** The coach's newest comments, each linking to the training it is about. Hidden when there are none. */
export function CoachComments({ comments }: { comments: RecentComment[] }) {
  if (!comments.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="text-muted-foreground size-4" aria-hidden /> Od trenéra
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {comments.map((c) => (
            <li key={c.id}>
              <Link href={`/activity/${c.activity_id}#komentare`} className="hover:bg-accent -mx-2 block rounded-lg px-2 py-1.5">
                <p className="line-clamp-2 text-sm">{c.body}</p>
                <p className="text-muted-foreground text-xs">
                  {c.activity_name ?? "Trénink"} · {formatCommentTime(c.created_at)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
