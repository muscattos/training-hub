import Link from "next/link";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { regionLabel } from "@/lib/checkin/body";
import type { ReadinessSnapshot } from "@/lib/checkin/queries";
import { LEVEL_COLOR, LEVEL_LABEL } from "@/lib/checkin/score";
import { AlertList, ScoreRing, TrendLine, WeekBars } from "./readiness-view";

/**
 * Overview card with today's readiness. `checkinHref` is set for the owner (button to
 * fill it in); the shared view passes nothing and stays read-only.
 */
export function ReadinessCard({ snapshot, checkinHref }: { snapshot: ReadinessSnapshot; checkinHref?: string }) {
  if (!snapshot.ready) return null; // table not created yet: no card instead of an error
  const { day, trend, alerts, series } = snapshot;
  if (!day && series.length === 0 && !checkinHref) return null; // nothing to show to the coach yet

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <CardTitle className="flex items-center gap-2">
            <Activity className="text-muted-foreground size-4" aria-hidden /> Připravenost
          </CardTitle>
          <CardDescription>Ranní check-in a trend za 7 dní</CardDescription>
        </div>
        {checkinHref && day && (
          <Button asChild variant="ghost" size="sm">
            <Link href={checkinHref}>Detail</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {day ? (
          <div className="flex items-center gap-4">
            <ScoreRing score={day.score} color={LEVEL_COLOR[day.level]} size={92} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-display text-xl leading-none font-semibold" style={{ color: LEVEL_COLOR[day.level] }}>
                {LEVEL_LABEL[day.level]}
              </span>
              {day.baseline != null && (
                <span className="text-muted-foreground text-xs">
                  {day.score - day.baseline >= 0 ? "+" : ""}
                  {Math.round(day.score - day.baseline)} proti průměru
                </span>
              )}
              {day.checkin.pains.length > 0 && (
                <span className="text-muted-foreground text-xs">
                  Bolest: {day.checkin.pains.map((p) => `${regionLabel(p.region)} ${p.intensity}/10`).join(", ")}
                </span>
              )}
            </div>
          </div>
        ) : checkinHref ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed p-3">
            <p className="text-muted-foreground text-sm">Dnešní check-in ještě chybí.</p>
            <Button asChild size="sm">
              <Link href={checkinHref}>Vyplnit (20 s)</Link>
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Dnešní check-in zatím není vyplněný.</p>
        )}
        {day && <AlertList alerts={alerts.slice(0, 3)} />}
        {series.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <WeekBars trend={trend} height={56} />
            <TrendLine trend={trend} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
