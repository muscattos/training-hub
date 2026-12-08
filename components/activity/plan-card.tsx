import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StructureView } from "@/components/calendar/structure-view";
import { categoryLabel } from "@/lib/calendar/category";
import type { CalendarPlan } from "@/lib/calendar/events";
import { StatusMark } from "@/components/today/status-mark";
import { formatDistance, formatDuration } from "@/lib/format";
import { secondsInTarget } from "@/lib/plan/compare";
import type { PlanStatus } from "@/lib/plan/pairing";
import { PlanPicker, type PlanOption } from "./plan-picker";

const STATUS_TEXT: Record<PlanStatus, string> = {
  planned: "naplánováno",
  done: "splněno",
  partial: "částečně",
  skipped: "vynecháno",
};

function dayText(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
}

/** Plan vs reality for one activity, plus the manual pairing picker. */
export function PlanCard({
  activityId,
  plan,
  status,
  nearby,
  actual,
  zoneSeconds,
  calendarHref = "/calendar",
  readOnly = false,
}: {
  activityId: string;
  plan: CalendarPlan | null;
  status: PlanStatus | null;
  nearby: CalendarPlan[];
  actual: { elapsed_s: number | null; distance_m: number | null };
  zoneSeconds: number[] | null;
  calendarHref?: string;
  /** Shared view: no manual pairing. */
  readOnly?: boolean;
}) {
  const options: PlanOption[] = nearby.map((p) => ({ id: p.id, label: `${dayText(p.date)} · ${categoryLabel(p.sport)} · ${p.title}` }));
  if (!plan && (readOnly || options.length === 0)) return null;
  const inZone = plan ? secondsInTarget(plan.target_zone, zoneSeconds) : null;
  const rows = plan
    ? [
        {
          label: "Trvání",
          plan: plan.planned_duration_s ? formatDuration(plan.planned_duration_s) : "–",
          actual: actual.elapsed_s ? formatDuration(actual.elapsed_s) : "–",
        },
        {
          label: "Vzdálenost",
          plan: plan.planned_distance_m ? formatDistance(plan.planned_distance_m) : "–",
          actual: actual.distance_m ? formatDistance(actual.distance_m) : "–",
        },
        ...(plan.target_zone
          ? [
              {
                label: "Cílová zóna",
                plan: plan.target_zone,
                actual:
                  inZone && inZone.total > 0
                    ? `${formatDuration(inZone.seconds)} v zóně (${Math.round((inZone.seconds / inZone.total) * 100)} %)`
                    : "–",
              },
            ]
          : []),
      ]
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {plan ? (
            <>
              Plán: {plan.title}
              {status && (
                <span className="text-muted-foreground ml-2 inline-flex items-center gap-1 text-sm font-normal">
                  <StatusMark status={status} />
                  {STATUS_TEXT[status]}
                </span>
              )}
            </>
          ) : (
            "Plán"
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {plan ? (
          <>
            <div className="-mx-1 overflow-x-auto px-1">
<table className="w-full max-w-xl text-sm tabular-nums">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="py-1 pr-3 font-medium" />
                  <th className="py-1 pr-3 font-medium">Plán ({dayText(plan.date)})</th>
                  <th className="py-1 font-medium">Skutečnost</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-t">
                    <td className="text-muted-foreground py-1 pr-3">{r.label}</td>
                    <td className="py-1 pr-3">{r.plan}</td>
                    <td className="py-1">{r.actual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
</div>
            {plan.description && <p className="text-sm whitespace-pre-line">{plan.description}</p>}
            {plan.structure?.steps ? (
              <StructureView steps={plan.structure.steps} />
            ) : plan.structure?.text ? (
              <p className="text-muted-foreground text-sm">{plan.structure.text}</p>
            ) : null}
          </>
        ) : (
          <p className="text-muted-foreground text-sm">Trénink není spárovaný s žádným plánem.</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {readOnly ? <span /> : <PlanPicker activityId={activityId} current={plan?.id ?? null} options={options} />}
          <Link href={calendarHref} className="text-muted-foreground text-sm hover:underline">
            Otevřít kalendář →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
