import { ActivityDetail } from "@/components/activity/activity-detail";
import { displayName, getAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function ActivityPage({ params }: PageProps<"/activity/[id]">) {
  const { id } = await params;
  const access = await getAccess();
  const name = access.status === "ok" ? displayName(access) : "Já";
  return <ActivityDetail supabase={await createClient()} id={id} athleteName={name} />;
}
