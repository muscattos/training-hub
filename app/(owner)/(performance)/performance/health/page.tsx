import { HealthView } from "@/components/health/health-view";
import { loadHealth } from "@/lib/health/queries";
import { healthMetrics } from "@/lib/health/series";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";

export default async function HealthPage() {
  const supabase = await createClient();
  const today = pragueToday();
  const { rows, readiness } = await loadHealth(supabase, today);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Zdraví</h1>
        <p className="text-muted-foreground text-sm">Připravenost z check-inu a data z hodinek za 90 dní.</p>
      </div>
      <HealthView metrics={healthMetrics(rows, readiness, today)} />
    </div>
  );
}
