import { notFound } from "next/navigation";
import { ProgressView } from "@/components/programs/progress-view";
import { pragueToday } from "@/lib/overview/queries";
import { loadProgress } from "@/lib/programs/progress-db";
import { createClient } from "@/lib/supabase/server";

export default async function ProgramProgressPage({ params }: PageProps<"/programs/[id]/progress">) {
  const { id } = await params;
  const programId = decodeURIComponent(id);
  const today = pragueToday();
  const data = await loadProgress(await createClient(), programId, today);
  if (!data) notFound();
  return <ProgressView data={data} today={today} backHref={`/programs/${encodeURIComponent(programId)}`} backLabel="Program" edit />;
}
