import Link from "next/link";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { EMPTY_EXERCISE } from "@/lib/exercises/validate";

export default function NewExercisePage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/exercises" className="text-muted-foreground text-sm">
        ← Knihovna cviků
      </Link>
      <h1 className="font-display text-[2rem] leading-tight font-semibold">Nový cvik</h1>
      <ExerciseForm id={null} initial={EMPTY_EXERCISE} />
    </div>
  );
}
