import { StrengthView } from "@/components/strength/strength-view";
import { pragueToday } from "@/lib/overview/queries";
import { exerciseNames, loadStrengthSets } from "@/lib/strength/queries";
import { createClient } from "@/lib/supabase/server";

export default async function StrengthPage({ searchParams }: PageProps<"/performance/strength">) {
  const { cvik } = await searchParams;
  const supabase = await createClient();
  const today = pragueToday();
  const sets = await loadStrengthSets(supabase, today);
  const names = await exerciseNames(supabase, [...new Set(sets.map((s) => s.exercise_id))]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Síla</h1>
        <p className="text-muted-foreground text-sm">Progrese cviků z programu i z vlastních jednotek za poslední rok.</p>
      </div>
      <StrengthView sets={sets} names={names} today={today} selected={typeof cvik === "string" ? cvik : undefined} hrefBase="/performance/strength" />
    </div>
  );
}
