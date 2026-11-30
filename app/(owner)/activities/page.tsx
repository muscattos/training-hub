import { ActivityList } from "@/components/activity/activity-list";
import { FitUpload } from "@/components/activity/fit-upload";
import { EmptyState } from "@/components/layout/empty-state";
import { listActivities } from "@/lib/activities/queries";
import { createClient } from "@/lib/supabase/server";

export default async function ActivitiesPage() {
  const supabase = await createClient();
  const activities = await listActivities(supabase);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Aktivity</h1>
      <FitUpload />
      {activities.length === 0 ? (
        <EmptyState title="Zatím žádné aktivity">Nahraj první FIT soubor výše.</EmptyState>
      ) : (
        <ActivityList activities={activities} />
      )}
    </div>
  );
}
