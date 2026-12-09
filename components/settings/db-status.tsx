import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMigrationStates } from "@/lib/db-status/queries";
import { STATUS_TEXT } from "@/lib/db-status/migrations";

/** Owner: which SQL migrations the database already has (server component, read-only probes). */
export async function DbStatus({ supabase }: { supabase: SupabaseClient }) {
  const states = await loadMigrationStates(supabase);
  const pending = states.filter((s) => s.status !== "ok");
  return (
    <div className="flex flex-col gap-3">
      <p className={`text-sm ${pending.length ? "text-destructive" : "text-success"}`}>
        {pending.length ? `Chybí ${pending.length} z ${states.length} migrací.` : `Všech ${states.length} migrací je spuštěných.`}
      </p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {states.map((s) => (
          <li key={s.file} className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span>
              {s.label} <code className="text-muted-foreground text-xs">{s.file.slice(0, 8)}</code>
            </span>
            <span className={s.status === "ok" ? "text-muted-foreground text-xs" : "text-destructive text-xs font-medium"}>{STATUS_TEXT[s.status]}</span>
          </li>
        ))}
      </ul>
      {pending.length > 0 && (
        <p className="text-muted-foreground text-xs">
          SQL soubory jsou v repozitáři ve složce <code>supabase/migrations</code> (a v projektu ve složce sql). Spusť je v Supabase → SQL Editor ve stejném pořadí.
        </p>
      )}
    </div>
  );
}
