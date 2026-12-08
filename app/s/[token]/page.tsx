import { OverviewView } from "@/components/overview/overview-view";
import { listActivities } from "@/lib/activities/queries";
import { loadOverview, pragueToday } from "@/lib/overview/queries";
import { loadReadinessSnapshot } from "@/lib/checkin/queries";
import { requireShare } from "@/lib/share/resolve";

export default async function SharedOverviewPage({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  const { supabase, base } = await requireShare(token);
  const [recent, data, readiness] = await Promise.all([
    listActivities(supabase, 5),
    loadOverview(supabase),
    loadReadinessSnapshot(supabase, pragueToday()),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Přehled tréninku</h1>
      <OverviewView data={data} recent={recent} readiness={readiness} hrefBase={`${base}/activity/`} calendarHref={`${base}/calendar`} />
    </div>
  );
}
