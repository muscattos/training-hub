import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, Pencil } from "lucide-react";
import { copyExercise } from "@/app/(owner)/(training)/exercises/actions";
import { DeleteExerciseButton } from "@/components/exercises/delete-button";
import { ExerciseView } from "@/components/exercises/exercise-view";
import { Button } from "@/components/ui/button";
import { copyCount, loadExercise } from "@/lib/exercises/db";
import { createClient } from "@/lib/supabase/server";

export default async function ExercisePage({ params }: PageProps<"/exercises/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [exercise, { data: claims }] = await Promise.all([loadExercise(supabase, id), supabase.auth.getClaims()]);
  if (!exercise) notFound();
  const own = exercise.owner_id !== null && exercise.owner_id === claims?.claims?.sub;
  const [copies, original] = await Promise.all([
    copyCount(supabase, exercise.id),
    exercise.forked_from ? loadExercise(supabase, exercise.forked_from) : null,
  ]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/exercises" className="text-muted-foreground text-sm">
        ← Knihovna cviků
      </Link>
      <ExerciseView exercise={exercise} />

      <p className="text-muted-foreground text-xs">
        {exercise.owner_id === null ? "Základní knihovna" : own ? "Tvůj cvik" : "Veřejný cvik jiného uživatele"}
        {own && ` · ${exercise.visibility === "public" ? "veřejný" : "vidíš jen ty"}`}
        {copies > 0 && ` · zkopírováno ${copies}×`}
        {original && (
          <>
            {" · kopie cviku "}
            <Link href={`/exercises/${original.id}`} className="underline">
              {original.name}
            </Link>
          </>
        )}
      </p>

      <div className="flex flex-wrap gap-2">
        {own ? (
          <>
            <Button asChild>
              <Link href={`/exercises/${exercise.id}/edit`}>
                <Pencil /> Upravit
              </Link>
            </Button>
            <DeleteExerciseButton id={exercise.id} />
          </>
        ) : (
          <form action={copyExercise.bind(null, exercise.id)}>
            <Button type="submit" variant="outline">
              <Copy /> Kopírovat do mých a upravit
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
