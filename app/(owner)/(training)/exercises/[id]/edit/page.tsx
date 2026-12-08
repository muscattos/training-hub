import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { loadExercise } from "@/lib/exercises/db";
import { createClient } from "@/lib/supabase/server";

export default async function EditExercisePage({ params }: PageProps<"/exercises/[id]/edit">) {
  const { id } = await params;
  const supabase = await createClient();
  const [exercise, { data: claims }] = await Promise.all([loadExercise(supabase, id), supabase.auth.getClaims()]);
  // only own exercises are editable; others can be copied from the detail page
  if (!exercise || exercise.owner_id === null || exercise.owner_id !== claims?.claims?.sub) notFound();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href={`/exercises/${exercise.id}`} className="text-muted-foreground text-sm">
        ← Zpět na cvik
      </Link>
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Upravit cvik</h1>
      <ExerciseForm id={exercise.id} initial={exercise} />
    </div>
  );
}
