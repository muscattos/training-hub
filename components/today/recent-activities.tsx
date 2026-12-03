import Link from "next/link";
import { Upload } from "lucide-react";
import { ActivityList } from "@/components/activity/activity-list";
import { FitUpload } from "@/components/activity/fit-upload";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ActivityListRow } from "@/lib/activities/queries";

/** Last few recordings and a fold-out FIT upload (Garmin sync usually brings them on its own). */
export function RecentActivities({ activities }: { activities: ActivityListRow[] }) {
  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle>Poslední tréninky</CardTitle>
        <Link href="/activities" className="text-muted-foreground hover:text-foreground text-sm">
          Všechny
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {activities.length ? <ActivityList activities={activities} /> : <EmptyState title="Zatím žádné aktivity" />}
        <details className="group">
          <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-2 text-sm">
            <Upload className="size-4" /> Nahrát FIT soubor
          </summary>
          <div className="pt-3">
            <FitUpload />
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
