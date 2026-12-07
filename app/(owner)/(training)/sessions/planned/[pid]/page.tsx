import { redirect } from "next/navigation";

/** Old address of a session in the calendar; the training page now lives under the calendar. */
export default async function PlannedSessionPage({ params }: PageProps<"/sessions/planned/[pid]">) {
  const { pid } = await params;
  redirect(`/calendar/${pid}`);
}
