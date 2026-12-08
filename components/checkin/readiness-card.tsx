import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { regionLabel } from "@/lib/checkin/body";
import type { ReadinessSnapshot } from "@/lib/checkin/queries";
import { LEVEL_COLOR, LEVEL_LABEL, type ReadinessDay } from "@/lib/checkin/score";
import { ReadinessScale } from "./readiness-scale";
import { AlertList, TrendLine, WeekBars } from "./readiness-view";

/** Today's readiness as an instrument readout: the score, the verdict in its colour, the delta and pains. */
export function ReadinessReadout({ day }: { day: ReadinessDay }) {
  const delta = day.baseline != null ? Math.round(day.score - day.baseline) : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-4">
        <p className="font-display num flex items-baseline leading-none font-semibold">
          <span className="text-[3.25rem]">{day.score}</span>
          <span className="text-muted-foreground ml-1 text-base font-medium">/100</span>
        </p>
        <div className="flex min-w-0 flex-col gap-1 pb-1">
          <span className="font-display text-xl leading-none font-semibold" style={{ color: LEVEL_COLOR[day.level] }}>
            {LEVEL_LABEL[day.level]}
          </span>
          {delta != null && (
            <span className="text-muted-foreground num text-xs">
              {delta >= 0 ? "+" : "−"}
              {Math.abs(delta)} proti tvému průměru
            </span>
          )}
        </div>
      </div>
      <ReadinessScale score={day.score} baseline={day.baseline} />
      {day.checkin.pains.length > 0 && (
        <p className="text-muted-foreground text-xs">
          Bolest: {day.checkin.pains.map((p) => `${regionLabel(p.region)} ${p.intensity}/10`).join(", ")}
        </p>
      )}
    </div>
  );
}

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
          <CardTitle>Připravenost</CardTitle>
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
          <ReadinessReadout day={day} />
        ) : checkinHref ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed p-3">
            <p className="text-muted-foreground text-sm">Dnešní check-in ještě chybí. Zabere 20 vteřin.</p>
            <Button asChild size="sm">
              <Link href={checkinHref}>Vyplnit</Link>
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Dnešní check-in zatím není vyplněný.</p>
        )}
        {day && <AlertList alerts={alerts.slice(0, 3)} />}
        {series.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <WeekBars trend={trend} height={48} />
            <TrendLine trend={trend} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
