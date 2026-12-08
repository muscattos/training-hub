import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { commentCountLabel } from "@/lib/comments/comments";
import type { ActivityListRow } from "@/lib/activities/queries";
import { sportLabel } from "@/lib/activities/sports";
import { activityLabel } from "@/lib/activities/activity-type";
import { activityCategory, categoryColor } from "@/lib/calendar/category";
import { formatDistance, formatDuration, formatLocalDateTime } from "@/lib/format";

/** Compact table of activities; on phones it collapses to name + key numbers. */
export function ActivityList({ activities, hrefBase = "/activity/" }: { activities: ActivityListRow[]; hrefBase?: string }) {
  return (
    <div className="overflow-hidden rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 text-muted-foreground text-left text-xs">
          <tr>
            <th className="hidden px-3 py-2 font-medium sm:table-cell">Datum</th>
            <th className="px-3 py-2 font-medium">Aktivita</th>
            <th className="px-3 py-2 text-right font-medium">Čas</th>
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Vzdálenost</th>
            <th className="hidden px-3 py-2 text-right font-medium md:table-cell">Převýšení</th>
            <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Ø TF</th>
          </tr>
        </thead>
        <tbody>
          {activities.map((a) => {
            const color = categoryColor(activityCategory(a));
            return (
            <tr key={a.id} className="hover:bg-accent/50 group border-t transition-colors duration-150">
              <td className="text-muted-foreground num hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                {formatLocalDateTime(a.start_time, a.timezone)}
              </td>
              {/* Phones hide the date column: the date moves under the name. */}
              <td className="relative px-3 py-2.5">
                <span className="mr-2 inline-block size-2.5 rounded-xs" style={{ background: color }} aria-hidden />
                <Link
                  href={`${hrefBase}${a.id}`}
                  className="font-semibold decoration-1 underline-offset-4 group-hover:underline after:absolute after:inset-0"
                >
                  {a.name ?? activityLabel(a, sportLabel)}
                </Link>
                {a.comment_count ? (
                  <Link
                    href={`${hrefBase}${a.id}#komentare`}
                    className="text-muted-foreground hover:text-foreground relative z-10 ml-2 inline-flex items-center gap-0.5 align-middle text-xs tabular-nums transition-colors duration-150"
                    title={commentCountLabel(a.comment_count)}
                    aria-label={commentCountLabel(a.comment_count)}
                  >
                    <MessageCircle className="size-3.5" aria-hidden />
                    {a.comment_count}
                  </Link>
                ) : null}
                <div className="text-muted-foreground text-xs">
                  <span className="tabular-nums sm:hidden">{formatLocalDateTime(a.start_time, a.timezone)} · </span>
                  {activityLabel(a, sportLabel)}
                  {a.load_kg ? ` · ${a.load_kg.toLocaleString("cs-CZ")} kg` : ""}
                </div>
              </td>
              <td className="num px-3 py-2.5 text-right whitespace-nowrap">
                {a.elapsed_s != null ? formatDuration(a.elapsed_s) : "–"}
                {a.distance_m ? <div className="text-muted-foreground text-xs sm:hidden">{formatDistance(a.distance_m)}</div> : null}
              </td>
              <td className="num hidden px-3 py-2.5 text-right sm:table-cell">
                {a.distance_m ? formatDistance(a.distance_m) : "–"}
              </td>
              <td className="num hidden px-3 py-2.5 text-right md:table-cell">
                {a.ascent_m ? `${Math.round(a.ascent_m)} m` : "–"}
              </td>
              <td className="num hidden px-3 py-2.5 text-right sm:table-cell">
                {a.avg_hr ? `${a.avg_hr} bpm` : "–"}
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
