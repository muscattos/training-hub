import type { Exercise } from "@/lib/programs/types";

/** Full description of one exercise (what, why, setup, steps, cues, errors, knee notes, video). */
export function ExerciseDetail({ ex, exercises }: { ex: Exercise; exercises: Record<string, Exercise> }) {
  const section = (label: string, text: string | null) =>
    text ? (
      <div>
        <div className="label-caps mb-0.5">{label}</div>
        <p className="text-sm whitespace-pre-line">{text}</p>
      </div>
    ) : null;
  const steps = ex.execution?.split("|").map((s) => s.trim()).filter(Boolean) ?? [];
  const ref = (id: string | null) => (id ? (exercises[id]?.name_cs ?? id) : null);
  return (
    <div className="flex flex-col gap-3">
      {ex.name_en && <p className="text-muted-foreground -mt-2 text-sm">{ex.name_en}</p>}
      {ex.equipment && <p className="text-sm">Vybavení: {ex.equipment}</p>}
      {section("Co to je", ex.what)}
      {section("K čemu", ex.purpose)}
      {section("Nastavení", ex.setup)}
      {steps.length > 0 && (
        <div>
          <div className="label-caps mb-0.5">Provedení</div>
          <ol className="list-decimal pl-5 text-sm">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {section("Na co myslet", ex.cues)}
      {section("Časté chyby", ex.common_errors)}
      {ex.knee_notes && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
          <div className="label-caps text-warning! mb-0.5">Koleno</div>
          <p className="text-sm">{ex.knee_notes}</p>
        </div>
      )}
      {(ex.regression_id || ex.progression_id) && (
        <p className="text-sm">
          {ex.regression_id && <>Lehčí varianta: {ref(ex.regression_id)}. </>}
          {ex.progression_id && <>Těžší varianta: {ref(ex.progression_id)}.</>}
        </p>
      )}
      {ex.video_url && (
        <a href={ex.video_url} target="_blank" rel="noreferrer" className="text-primary text-sm underline">
          Video
        </a>
      )}
      {ex.sources && <p className="text-muted-foreground text-xs">Zdroje: {ex.sources}</p>}
    </div>
  );
}
