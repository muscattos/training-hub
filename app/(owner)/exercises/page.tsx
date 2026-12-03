import Link from "next/link";
import { Plus } from "lucide-react";
import { ExerciseBrowser } from "@/components/exercises/exercise-browser";
import { TrainingTabs } from "@/components/sessions/training-tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { loadExercises } from "@/lib/exercises/db";
import { createClient } from "@/lib/supabase/server";

export default async function ExercisesPage() {
  const supabase = await createClient();
  const [{ exercises, error }, { data: claims }, { count: programExercises }] = await Promise.all([
    loadExercises(supabase),
    supabase.auth.getClaims(),
    supabase.from("program_exercises").select("exercise_id", { count: "exact", head: true }),
  ]);
  const userId = claims?.claims?.sub ?? null;

  return (
    <div className="flex flex-col gap-6">
      <TrainingTabs active="exercises" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Knihovna cviků</h1>
          <p className="text-muted-foreground text-sm">
            Základní cviky s popisem provedení a tvoje vlastní.
            {!!programExercises && (
              <>
                {" "}
                Cviky Projektu 102 jsou v{" "}
                <Link href="/exercises/program" className="text-primary">
                  knihovně programu
                </Link>
                .
              </>
            )}
          </p>
        </div>
        {!error && (
          <Button asChild>
            <Link href="/exercises/new">
              <Plus /> Nový cvik
            </Link>
          </Button>
        )}
      </div>

      {error === "missing_table" ? (
        <Card>
          <CardContent className="flex flex-col gap-2 text-sm">
            <p className="font-medium">Knihovna cviků ještě není v databázi.</p>
            <p className="text-muted-foreground">
              V Supabase → SQL Editor spusť nejdřív <code>supabase/migrations/20261203000000_exercises.sql</code> a pak{" "}
              <code>supabase/seed/exercises.sql</code> (naplní základní cviky).
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="text-destructive text-sm">Načtení selhalo: {error}</CardContent>
        </Card>
      ) : (
        <ExerciseBrowser exercises={exercises} userId={userId} />
      )}
    </div>
  );
}
