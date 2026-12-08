import { Upload } from "lucide-react";
import { ActivityList } from "@/components/activity/activity-list";
import { FitUpload } from "@/components/activity/fit-upload";
import { EmptyState } from "@/components/layout/empty-state";
import { Section } from "@/components/layout/section";
import type { ActivityListRow } from "@/lib/activities/queries";

/** Last few recordings and a fold-out FIT upload (Garmin sync usually brings them on its own). */
export function RecentActivities({ activities }: { activities: ActivityListRow[] }) {
  return (
    <Section title="Poslední tréninky" href="/activities" hrefLabel="Všechny">
      {activities.length ? (
        <ActivityList activities={activities} />
      ) : (
        <EmptyState title="Zatím žádné aktivity">Garmin je sem stáhne sám, nebo nahraj FIT soubor níž.</EmptyState>
      )}
      <details className="group">
        <summary className="text-muted-foreground hover:text-foreground flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm transition-colors duration-150">
          <Upload className="size-4" aria-hidden /> Nahrát FIT soubor
        </summary>
        <div className="pt-2">
          <FitUpload />
        </div>
      </details>
    </Section>
  );
}
