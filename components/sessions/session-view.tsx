import Link from "next/link";
import { labelItems, SESSION_KINDS, sessionStats, type SessionRow } from "@/lib/sessions/model";
import { label } from "@/lib/exercises/vocab";
import { formatRest } from "@/lib/sessions/format";

/** Read-only session: header, stats and the exercise lines with block labels (A, B1, B2…). */
export function SessionView({ session: s, hideKind = false }: { session: SessionRow; hideKind?: boolean }) {
  const st = sessionStats(s.items);
  const lines = labelItems(s.items);
  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[2rem] leading-tight font-semibold break-words">{s.title}</h1>
        <p className="text-muted-foreground text-sm">
          {!hideKind && `${label(SESSION_KINDS, s.kind)} · `}{st.exercises} cviků · {st.sets} sérií · {s.duration_min ? `${s.duration_min} min` : `odhad ~${st.estMin} min`}
        </p>
      </header>
      {s.description && <p className="text-sm leading-relaxed whitespace-pre-line">{s.description}</p>}

      {lines.length === 0 ? (
        <p className="text-muted-foreground text-sm">Jednotka zatím nemá žádné cviky.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {lines.map((it) => (
            <li key={it.index} className="bg-card flex gap-3 rounded-lg border p-3">
              <span className="bg-primary/15 text-primary flex h-7 min-w-9 items-center justify-center rounded-md px-1.5 text-sm font-semibold">{it.label}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {it.exercise_id ? (
                  <Link href={`/exercises/${it.exercise_id}`} className="font-medium break-words hover:underline">
                    {it.name}
                  </Link>
                ) : (
                  <span className="font-medium break-words">{it.name}</span>
                )}
                <span className="text-sm">
                  {it.sets} × {it.reps}
                  {it.load && ` · ${it.load}`}
                  {it.tempo && ` · tempo ${it.tempo}`}
                  {it.rest_s != null && ` · pauza ${formatRest(it.rest_s)}`}
                </span>
                {it.note && <span className="text-muted-foreground text-xs">{it.note}</span>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
