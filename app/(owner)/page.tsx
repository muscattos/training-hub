import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { EmptyState } from "@/components/layout/empty-state";
import { ActivityList } from "@/components/activity/activity-list";
import { listActivities } from "@/lib/activities/queries";
import { createClient } from "@/lib/supabase/server";

export default async function OverviewPage() {
  const supabase = await createClient();
  const recent = await listActivities(supabase, 5);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Přehled</h1>
        {recent.length === 0 && (
          <p className="text-muted-foreground text-sm">Zatím tu nic není. Data přibudou po nahrání prvního tréninku.</p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tento týden vs. plán</CardTitle>
            <CardDescription>Objem, počet tréninků a splnění plánu</CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState title="Žádné tréninky tento týden" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Zátěž</CardTitle>
            <CardDescription>Fitness / Únava / Forma za 90 dní</CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState title="Zatím bez dat" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rozložení intenzity</CardTitle>
            <CardDescription>Čas v tepových zónách za 4 týdny</CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState title="Zatím bez dat" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Poslední tréninky</CardTitle>
            <CardDescription>5 nejnovějších aktivit</CardDescription>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <EmptyState title="Žádné aktivity">
                <Link href="/activities" className="underline">
                  Nahraj FIT soubor
                </Link>
              </EmptyState>
            ) : (
              <ActivityList activities={recent} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
