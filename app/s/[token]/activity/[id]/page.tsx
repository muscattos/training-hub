import { ActivityDetail } from "@/components/activity/activity-detail";
import { requireShare } from "@/lib/share/resolve";

export default async function SharedActivityPage({ params }: PageProps<"/s/[token]/activity/[id]">) {
  const { token, id } = await params;
  const { supabase, base, privacyZoneM } = await requireShare(token);
  return <ActivityDetail supabase={supabase} id={id} shared={{ token, base, privacyZoneM }} />;
}
