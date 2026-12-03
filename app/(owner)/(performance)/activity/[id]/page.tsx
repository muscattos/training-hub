import { ActivityDetail } from "@/components/activity/activity-detail";
import { createClient } from "@/lib/supabase/server";

export default async function ActivityPage({ params }: PageProps<"/activity/[id]">) {
  const { id } = await params;
  return <ActivityDetail supabase={await createClient()} id={id} />;
}
