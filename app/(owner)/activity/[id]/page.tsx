import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import { ActivityExplorer } from "@/components/activity/activity-explorer";
import { buildChartSeries, trackPoints } from "@/lib/activities/chart-series";
import { downsampleStreams } from "@/lib/fit/downsample";
import { getActivity, loadStreamsFile } from "@/lib/activities/queries";
import { sportLabel } from "@/lib/activities/sports";
import { activityLabel, isActivityType, isTerrain, TERRAINS } from "@/lib/activities/activity-type";
import { ActivityDetailsForm } from "@/components/activity/details-form";
import { lastBodyMass } from "@/lib/activities/queries";
import { loadDistance, loadPercent, pandolfEnergyKcal } from "@/lib/analytics/rucking";
import { formatSpeedKmh, usesPace } from "@/lib/activities/display";
import { formatDistance, formatDuration, formatLocalDateTime, formatPace } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ActivityPage({ params }: PageProps<"/activity/[id]">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const result = await getActivity(supabase, id);
  if (!result) notFound();
  const { activity: a, laps } = result;
  const extra = await loadStreamsFile(supabase, a.streams_path);

  // ~2000 points are plenty for a screen-wide chart and keep the page light
  const preview = extra ? downsampleStreams(extra.streams, 2000) : null;
  const series = preview ? buildChartSeries(preview, a.sport) : [];
  const track = preview && a.has_gps ? trackPoints(preview) : [];

  const bodyMassHint = a.body_mass_kg ? null : await lastBodyMass(supabase);

  // Rucking: load metrics and Pandolf energy estimate when the inputs are known
  const terrain = isTerrain(a.terrain) ? TERRAINS[a.terrain] : null;
  const ruck =
    a.load_kg != null
      ? {
          kgKm: a.distance_m ? loadDistance(a.load_kg, a.distance_m) : null,
          pct: a.body_mass_kg ? loadPercent(a.load_kg, a.body_mass_kg) : null,
          kcal:
            a.body_mass_kg && extra
              ? pandolfEnergyKcal(extra.streams, a.body_mass_kg, a.load_kg, terrain?.factor ?? 1.0)
              : null,
        }
      : null;

  const pace = usesPace(a.sport);
  const speed = (v: number | null) => (v ? (pace ? formatPace(v) : formatSpeedKmh(v)) : "–");

  const tiles: { label: string; value: string }[] = [
    { label: "Celkový čas", value: a.elapsed_s != null ? formatDuration(a.elapsed_s) : "–" },
    { label: "Čas v pohybu", value: a.moving_s != null ? formatDuration(a.moving_s) : "–" },
    ...(a.distance_m ? [{ label: "Vzdálenost", value: formatDistance(a.distance_m) }] : []),
    ...(a.avg_speed ? [{ label: pace ? "Ø tempo" : "Ø rychlost", value: speed(a.avg_speed) }] : []),
    ...(a.ascent_m ? [{ label: "Stoupání / klesání", value: `${Math.round(a.ascent_m)} / ${Math.round(a.descent_m ?? 0)} m` }] : []),
    ...(a.avg_hr ? [{ label: "Ø / max TF", value: `${a.avg_hr} / ${a.max_hr ?? "–"} bpm` }] : []),
    ...(a.avg_cadence ? [{ label: "Ø kadence", value: `${a.avg_cadence} ${pace ? "kroků/min" : "ot/min"}` }] : []),
    ...(a.calories ? [{ label: "Kalorie", value: `${a.calories} kcal` }] : []),
    ...(a.te_aerobic != null
      ? [{ label: "Training Effect (aerob. / anaerob.)", value: `${a.te_aerobic.toFixed(1)} / ${(a.te_anaerobic ?? 0).toFixed(1)}` }]
      : []),
  ];

  const hasGct = laps.some((l) => l.avg_gct_ms);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/activities" className="text-muted-foreground text-sm hover:underline">
          ← Aktivity
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{a.name ?? activityLabel(a, sportLabel)}</h1>
        <p className="text-muted-foreground text-sm">
          {activityLabel(a, sportLabel)} · {formatLocalDateTime(a.start_time, a.timezone)}
          {extra?.devices.length ? ` · ${extra.devices.join(", ")}` : ""}
          {extra?.isManual ? " · ručně zadaná aktivita" : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border p-3">
            <div className="text-muted-foreground text-xs">{t.label}</div>
            <div className="text-lg font-semibold tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>

      {ruck && (
        <Card>
          <CardHeader>
            <CardTitle>Rucking</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Zátěž</div>
                <div className="text-lg font-semibold tabular-nums">{a.load_kg!.toLocaleString("cs-CZ")} kg</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">% tělesné váhy</div>
                <div className="text-lg font-semibold tabular-nums">{ruck.pct != null ? `${Math.round(ruck.pct)} %` : "–"}</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Zátěž × vzdálenost</div>
                <div className="text-lg font-semibold tabular-nums">
                  {ruck.kgKm != null ? `${Math.round(ruck.kgKm).toLocaleString("cs-CZ")} kg·km` : "–"}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground text-xs">Energie (Pandolf)</div>
                <div className="text-lg font-semibold tabular-nums">{ruck.kcal != null ? `${Math.round(ruck.kcal)} kcal` : "–"}</div>
              </div>
            </div>
            <p className="text-muted-foreground text-xs">
              Terén: {terrain?.label ?? "nevyplněno (počítá se jako asfalt)"}. Pandolfova rovnice odhaduje výdej energie z
              tělesné váhy, zátěže, rychlosti, sklonu a terénu; z kopce počítá jako po rovině.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{track.length > 1 ? "Trasa a grafy" : "Grafy"}</CardTitle>
        </CardHeader>
        <CardContent>
          {preview && (series.length > 0 || track.length > 1) ? (
            <ActivityExplorer t={preview.t} series={series} track={track} />
          ) : (
            <EmptyState title="Bez časových řad">
              {extra?.isManual ? "Ručně zadaná aktivita nemá záznam z hodinek." : "Soubor neobsahuje data pro grafy."}
            </EmptyState>
          )}
        </CardContent>
      </Card>

      {laps.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Kola</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="py-1 pr-3 font-medium">#</th>
                  <th className="py-1 pr-3 text-right font-medium">Čas</th>
                  <th className="py-1 pr-3 text-right font-medium">Vzdálenost</th>
                  <th className="py-1 pr-3 text-right font-medium">{pace ? "Tempo" : "Rychlost"}</th>
                  <th className="py-1 pr-3 text-right font-medium">Ø / max TF</th>
                  <th className="py-1 pr-3 text-right font-medium">Kadence</th>
                  <th className="py-1 pr-3 text-right font-medium">Stoupání</th>
                  {hasGct && <th className="py-1 text-right font-medium">GCT</th>}
                </tr>
              </thead>
              <tbody>
                {laps.map((l) => (
                  <tr key={l.idx} className="border-t">
                    <td className="py-1 pr-3">{l.idx + 1}</td>
                    <td className="py-1 pr-3 text-right">{l.elapsed_s != null ? formatDuration(l.elapsed_s) : "–"}</td>
                    <td className="py-1 pr-3 text-right">{l.distance_m ? formatDistance(l.distance_m) : "–"}</td>
                    <td className="py-1 pr-3 text-right">{speed(l.avg_speed)}</td>
                    <td className="py-1 pr-3 text-right">{l.avg_hr ? `${l.avg_hr} / ${l.max_hr ?? "–"}` : "–"}</td>
                    <td className="py-1 pr-3 text-right">{l.avg_cadence ?? "–"}</td>
                    <td className="py-1 pr-3 text-right">{l.ascent_m != null ? `${Math.round(l.ascent_m)} m` : "–"}</td>
                    {hasGct && <td className="py-1 text-right">{l.avg_gct_ms ? `${Math.round(l.avg_gct_ms)} ms` : "–"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {extra && extra.sets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Série</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="py-1 pr-3 font-medium">#</th>
                  <th className="py-1 pr-3 font-medium">Cvik</th>
                  <th className="py-1 pr-3 text-right font-medium">Opakování</th>
                  <th className="py-1 pr-3 text-right font-medium">Váha</th>
                  <th className="py-1 text-right font-medium">Doba</th>
                </tr>
              </thead>
              <tbody>
                {extra.sets
                  .filter((s) => s.type !== "rest")
                  .map((s, i) => (
                    <tr key={i} className="border-t">
                      <td className="py-1 pr-3">{i + 1}</td>
                      <td className="py-1 pr-3">{s.category ?? "–"}</td>
                      <td className="py-1 pr-3 text-right">{s.repetitions ?? "–"}</td>
                      <td className="py-1 pr-3 text-right">{s.weightKg ? `${s.weightKg} kg` : "–"}</td>
                      <td className="py-1 text-right">{s.durationS != null ? formatDuration(s.durationS) : "–"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Typ a vlastnosti aktivity</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityDetailsForm
            activityId={a.id}
            initial={{
              activity_type: isActivityType(a.activity_type) ? a.activity_type : null,
              load_kg: a.load_kg,
              body_mass_kg: a.body_mass_kg,
              terrain: isTerrain(a.terrain) ? a.terrain : null,
              extra: a.extra ?? {},
            }}
            watchSportLabel={sportLabel(a.sport, a.sub_sport)}
            suggestedBodyMass={bodyMassHint}
          />
        </CardContent>
      </Card>
    </div>
  );
}
