import { LineChart } from "@/components/charts/line-chart";
import { exerciseProgress, type LoggedSet } from "@/lib/programs/progress";

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("cs-CZ");
const short = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)}. ${Number(m)}.`;
};

/** e1RM and volume charts plus the last few days of one exercise. Nothing when it was never logged. */
export function ExerciseProgress({ sets, exerciseId, name }: { sets: LoggedSet[]; exerciseId: string; name: string }) {
  const points = exerciseProgress(sets, exerciseId);
  if (!points.length) return null;
  const e1 = points.filter((p) => p.e1rm !== null).map((p) => ({ date: p.date, value: p.e1rm! }));
  const vol = points.filter((p) => p.volume > 0).map((p) => ({ date: p.date, value: p.volume }));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        {e1.length > 0 && (
          <div>
            <div className="text-muted-foreground text-xs">Odhad 1RM (Epley, kg)</div>
            <LineChart points={e1} unit="kg" title={`${name}: odhad 1RM`} />
          </div>
        )}
        {vol.length > 0 && (
          <div>
            <div className="text-muted-foreground text-xs">Objem za den (kg × opak.)</div>
            <LineChart points={vol} unit="kg" title={`${name}: objem`} />
          </div>
        )}
      </div>
      <div className="-mx-1 overflow-x-auto px-1">
<table className="w-full text-sm tabular-nums">
        <thead className="text-muted-foreground text-xs">
          <tr className="text-left">
            <th className="font-normal">Den</th>
            <th className="font-normal">Série</th>
            <th className="font-normal">Max kg</th>
            <th className="font-normal">e1RM</th>
            <th className="font-normal">Objem</th>
          </tr>
        </thead>
        <tbody>
          {points
            .slice(-6)
            .reverse()
            .map((p) => (
              <tr key={p.date} className="border-t">
                <td className="py-1">{short(p.date)}</td>
                <td>{p.sets}</td>
                <td>{p.bestLoad !== null ? fmt(p.bestLoad) : "–"}</td>
                <td>{p.e1rm !== null ? fmt(p.e1rm) : "–"}</td>
                <td>{p.volume ? fmt(p.volume) : "–"}</td>
              </tr>
            ))}
        </tbody>
      </table>
</div>
      {!e1.length && <p className="text-muted-foreground text-xs">Odhad 1RM jen ze sérií s kilogramy a 1–12 opakováními.</p>}
    </div>
  );
}
