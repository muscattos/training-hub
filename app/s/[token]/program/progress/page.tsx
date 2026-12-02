import { notFound } from "next/navigation";
import { ProgressView } from "@/components/programs/progress-view";
import { pragueToday } from "@/lib/overview/queries";
import { activeProgram } from "@/lib/programs/library-db";
import { loadProgress } from "@/lib/programs/progress-db";
import { requireShare } from "@/lib/share/resolve";

/** Read-only compliance, gates, tests and exercise progress for the coach. */
export default async function SharedProgressPage({ params }: PageProps<"/s/[token]/program/progress">) {
  const { token } = await params;
  const { supabase, base } = await requireShare(token);
  const program = await activeProgram(supabase).catch(() => null);
  const today = pragueToday();
  const data = program ? await loadProgress(supabase, program.id, today) : null;
  if (!data) notFound();
  return <ProgressView data={data} today={today} backHref={`${base}/program`} backLabel="Program" />;
}
