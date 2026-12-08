import { OverviewView } from "@/components/overview/overview-view";
import { listActivities } from "@/lib/activities/queries";
import { loadOverview } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";

/** Výkon → Přehled: load, volume, intensity and trends. Today's readiness lives on "Dnes". */
export default async function PerformancePage() {
  const supabase = await createClient();
  const [recent, data] = await Promise.all([listActivities(supabase, 5), loadOverview(supabase)]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Přehled tréninku</h1>
        {recent.length === 0 && (
          <p className="text-muted-foreground text-sm">Zatím tu nic není. Data přibudou po nahrání prvního tréninku.</p>
        )}
      </div>
      <OverviewView data={data} recent={recent} hrefBase="/activity/" calendarHref="/calendar" />
    </div>
  );
}
