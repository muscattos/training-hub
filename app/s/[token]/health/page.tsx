import { HealthView } from "@/components/health/health-view";
import { loadHealth } from "@/lib/health/queries";
import { healthMetrics } from "@/lib/health/series";
import { pragueToday } from "@/lib/overview/queries";
import { requireShare } from "@/lib/share/resolve";

/** Read-only trends for the coach. Weight stays private, as in the shared check-in card. */
export default async function SharedHealthPage({ params }: PageProps<"/s/[token]/health">) {
  const { token } = await params;
  const { supabase } = await requireShare(token);
  const today = pragueToday();
  const { rows, readiness } = await loadHealth(supabase, today);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Zdraví</h1>
      <HealthView metrics={healthMetrics(rows, readiness, today, { includeWeight: false })} />
    </div>
  );
}
