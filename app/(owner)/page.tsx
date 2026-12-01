import { OverviewView } from "@/components/overview/overview-view";
import { listActivities } from "@/lib/activities/queries";
import { loadOverview, pragueToday } from "@/lib/overview/queries";
import { loadReadinessSnapshot } from "@/lib/checkin/queries";
import { createClient } from "@/lib/supabase/server";

export default async function OverviewPage() {
  const supabase = await createClient();
  const [recent, data, readiness] = await Promise.all([
    listActivities(supabase, 5),
    loadOverview(supabase),
    loadReadinessSnapshot(supabase, pragueToday()),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Přehled</h1>
        {recent.length === 0 && (
          <p className="text-muted-foreground text-sm">Zatím tu nic není. Data přibudou po nahrání prvního tréninku.</p>
        )}
      </div>
      <OverviewView data={data} recent={recent} readiness={readiness} checkinHref="/checkin" hrefBase="/activity/" calendarHref="/calendar" />
    </div>
  );
}
