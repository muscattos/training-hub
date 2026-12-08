import { StrengthView } from "@/components/strength/strength-view";
import { pragueToday } from "@/lib/overview/queries";
import { requireShare } from "@/lib/share/resolve";
import { exerciseNames, loadStrengthSets } from "@/lib/strength/queries";

export default async function SharedStrengthPage({ params, searchParams }: PageProps<"/s/[token]/strength">) {
  const [{ token }, { cvik }] = await Promise.all([params, searchParams]);
  const { supabase, base } = await requireShare(token);
  const today = pragueToday();
  const sets = await loadStrengthSets(supabase, today);
  const names = await exerciseNames(supabase, [...new Set(sets.map((s) => s.exercise_id))]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Síla</h1>
      <StrengthView sets={sets} names={names} today={today} selected={typeof cvik === "string" ? cvik : undefined} hrefBase={`${base}/strength`} />
    </div>
  );
}
