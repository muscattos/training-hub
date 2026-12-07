import type { ExerciseRow } from "@/lib/exercises/types";
import { EQUIPMENT, LEVELS, MUSCLES, PATTERNS, label } from "@/lib/exercises/vocab";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{title}</h2>
      {children}
    </section>
  );
}

function Chips({ items, tone = "muted" }: { items: string[]; tone?: "primary" | "muted" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className={tone === "primary" ? "bg-primary/15 text-primary rounded-full px-2.5 py-0.5 text-xs" : "bg-muted rounded-full px-2.5 py-0.5 text-xs"}>
          {t}
        </span>
      ))}
    </div>
  );
}

/** Read-only exercise card: what, muscles, setup, steps, cues and errors. Empty sections are hidden. */
export function ExerciseView({ exercise: e, hideTitle = false }: { exercise: ExerciseRow; /** In a sheet that already shows the name. */ hideTitle?: boolean }) {
  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        {!hideTitle && <h1 className="text-2xl font-semibold tracking-tight break-words">{e.name}</h1>}
        <p className="text-muted-foreground text-sm">
          {[e.name_en, label(PATTERNS, e.pattern), label(LEVELS, e.level), e.unilateral ? "jednostranně" : null].filter(Boolean).join(" · ")}
        </p>
      </header>

      {e.description && <p className="leading-relaxed">{e.description}</p>}

      <Section title="Svaly">
        <Chips tone="primary" items={e.primary_muscles.map((m) => label(MUSCLES, m))} />
        {e.secondary_muscles.length > 0 && <Chips items={e.secondary_muscles.map((m) => label(MUSCLES, m))} />}
      </Section>

      {e.equipment.length > 0 && (
        <Section title="Vybavení">
          <Chips items={e.equipment.map((q) => label(EQUIPMENT, q))} />
        </Section>
      )}

      {e.setup && (
        <Section title="Výchozí pozice">
          <p className="text-sm leading-relaxed">{e.setup}</p>
        </Section>
      )}

      {e.steps.length > 0 && (
        <Section title="Provedení">
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm leading-relaxed">
            {e.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </Section>
      )}

      {e.cues.length > 0 && (
        <Section title="Na co myslet">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {e.cues.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </Section>
      )}

      {e.common_errors.length > 0 && (
        <Section title="Časté chyby">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {e.common_errors.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </Section>
      )}

      {e.video_url && (
        <Section title="Video">
          <a href={e.video_url} target="_blank" rel="noopener noreferrer nofollow" className="text-primary text-sm break-all underline">
            {e.video_url}
          </a>
        </Section>
      )}
    </article>
  );
}
