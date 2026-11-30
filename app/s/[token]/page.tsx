import { OverviewView } from "@/components/overview/overview-view";
import { listActivities } from "@/lib/activities/queries";
import { loadOverview } from "@/lib/overview/queries";
import { requireShare } from "@/lib/share/resolve";

export default async function SharedOverviewPage({ params }: PageProps<"/s/[token]">) {
  const { token } = await params;
  const { supabase, base } = await requireShare(token);
  const [recent, data] = await Promise.all([listActivities(supabase, 5), loadOverview(supabase)]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Přehled tréninku</h1>
      <OverviewView data={data} recent={recent} hrefBase={`${base}/activity/`} calendarHref={`${base}/calendar`} />
    </div>
  );
}
