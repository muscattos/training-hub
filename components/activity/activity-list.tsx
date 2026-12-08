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
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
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
            <tr key={a.id} className="hover:bg-muted/50 group border-t transition-colors">
              <td
                className="text-muted-foreground hidden border-l-[3px] px-3 py-2 whitespace-nowrap tabular-nums sm:table-cell"
                style={{ borderLeftColor: color }}
              >
                {formatLocalDateTime(a.start_time, a.timezone)}
              </td>
              {/* Phones hide the date column: its colour bar and the date move into this cell. */}
              <td className="relative border-l-[3px] px-3 py-2 sm:border-l-0" style={{ borderLeftColor: color }}>
                <Link href={`${hrefBase}${a.id}`} className="group-hover:text-primary font-medium transition-colors after:absolute after:inset-0">
                  {a.name ?? activityLabel(a, sportLabel)}
                </Link>
                {a.comment_count ? (
                  <Link
                    href={`${hrefBase}${a.id}#komentare`}
                    className="text-muted-foreground hover:text-primary relative z-10 ml-2 inline-flex items-center gap-0.5 align-middle text-xs tabular-nums transition-colors"
                    title={commentCountLabel(a.comment_count)}
                    aria-label={commentCountLabel(a.comment_count)}
                  >
                    <MessageCircle className="size-3.5" />
                    {a.comment_count}
                  </Link>
                ) : null}
                <div className="text-muted-foreground text-xs">
                  <span className="tabular-nums sm:hidden">{formatLocalDateTime(a.start_time, a.timezone)} · </span>
                  {activityLabel(a, sportLabel)}
                  {a.load_kg ? ` · ${a.load_kg.toLocaleString("cs-CZ")} kg` : ""}
                </div>
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                {a.elapsed_s != null ? formatDuration(a.elapsed_s) : "–"}
              </td>
              <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
                {a.distance_m ? formatDistance(a.distance_m) : "–"}
              </td>
              <td className="hidden px-3 py-2 text-right tabular-nums md:table-cell">
                {a.ascent_m ? `${Math.round(a.ascent_m)} m` : "–"}
              </td>
              <td className="hidden px-3 py-2 text-right tabular-nums sm:table-cell">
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
