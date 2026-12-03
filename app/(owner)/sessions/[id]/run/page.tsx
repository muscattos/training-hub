import { notFound } from "next/navigation";
import { SessionRun } from "@/components/sessions/session-run";
import { pragueToday } from "@/lib/overview/queries";
import { loadTemplateRun } from "@/lib/sessions/run-db";
import { createClient } from "@/lib/supabase/server";

/** "Odcvičit teď": run a template today without putting it into the calendar first. */
export default async function RunSessionPage({ params }: PageProps<"/sessions/[id]/run">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = await loadTemplateRun(await createClient(), id, pragueToday());
  if (!ctx) notFound();
  return <SessionRun ctx={ctx} backHref={`/sessions/${id}`} />;
}
