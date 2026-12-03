import { notFound } from "next/navigation";
import { WorkoutMode } from "@/components/programs/workout-mode";
import { loadSessionView } from "@/lib/programs/session-db";
import { createClient } from "@/lib/supabase/server";

export default async function ProgramSessionPage({ params }: PageProps<"/programs/[id]/session/[sid]">) {
  const { id, sid } = await params;
  const supabase = await createClient();
  const view = await loadSessionView(supabase, decodeURIComponent(id), decodeURIComponent(sid));
  if (!view) notFound();
  return <WorkoutMode view={view} />;
}
