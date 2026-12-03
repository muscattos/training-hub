import { notFound } from "next/navigation";
import { SessionRun } from "@/components/sessions/session-run";
import { loadPlannedRun } from "@/lib/sessions/run-db";
import { createClient } from "@/lib/supabase/server";

/** Run the calendar copy of a session. */
export default async function RunPlannedPage({ params }: PageProps<"/sessions/planned/[pid]/run">) {
  const { pid } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(pid)) notFound();
  const ctx = await loadPlannedRun(await createClient(), pid);
  if (!ctx) notFound();
  return <SessionRun ctx={ctx} backHref={`/sessions/planned/${pid}`} />;
}
