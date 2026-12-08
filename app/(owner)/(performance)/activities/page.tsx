import { ActivityBrowser } from "@/components/activity/activity-browser";
import { FitUpload } from "@/components/activity/fit-upload";
import { EmptyState } from "@/components/layout/empty-state";
import { listActivities } from "@/lib/activities/queries";
import { createClient } from "@/lib/supabase/server";

export default async function ActivitiesPage() {
  const supabase = await createClient();
  // a year or so of training; filtering happens in the browser
  const activities = await listActivities(supabase, 500);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Aktivity</h1>
      <FitUpload />
      {activities.length === 0 ? (
        <EmptyState title="Zatím žádné aktivity">Nahraj první FIT soubor výše.</EmptyState>
      ) : (
        <ActivityBrowser activities={activities} />
      )}
    </div>
  );
}
