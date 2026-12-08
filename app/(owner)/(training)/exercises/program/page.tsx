import Link from "next/link";
import { ExerciseLibrary } from "@/components/programs/exercise-library";
import { Card, CardContent } from "@/components/ui/card";
import { loadLibrary } from "@/lib/programs/library-db";
import { createClient } from "@/lib/supabase/server";

export default async function ExercisesPage() {
  const library = await loadLibrary(await createClient()).catch(() => null);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/exercises" className="text-muted-foreground text-sm">← Knihovna cviků</Link>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Cviky programu</h1>
        <p className="text-muted-foreground text-sm">
          {library ? library.title : "Cviky aktivního programu"} · popis, alternativy a progrese ze zapsaných sérií.
        </p>
      </div>
      {library ? (
        <ExerciseLibrary library={library} />
      ) : (
        <Card>
          <CardContent className="text-sm">
            Zatím není aktivní žádný program. Naimportuj ho na stránce <Link href="/programs" className="underline">Programy</Link>.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
