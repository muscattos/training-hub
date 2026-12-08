import Link from "next/link";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, Clock, MessageCircle, Flame, Footprints, Gauge, HeartPulse, Mountain, Route, Timer, Zap, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatTile } from "@/components/ui/stat-tile";
import { activityCategory, categoryColor, categoryLabel } from "@/lib/calendar/category";
import { EmptyState } from "@/components/layout/empty-state";
import { ActivityExplorer } from "@/components/activity/activity-explorer";
import { ExplorerProvider } from "@/components/activity/explorer-context";
import { LapTable } from "@/components/activity/lap-table";
import { buildChartSeries, trackPoints } from "@/lib/activities/chart-series";
import { downsampleStreams } from "@/lib/fit/downsample";
import { ZoneBars } from "@/components/activity/zone-bars";
import { bestAverageOver, bestTimeForDistance, hrRecovery } from "@/lib/analytics/efforts";
import { computeActivityMetrics } from "@/lib/analytics/metrics";
import { settingsForDate } from "@/lib/settings/athlete";
import { listSettings } from "@/lib/settings/queries";
import { getActivity, loadStreamsFile } from "@/lib/activities/queries";
import { sportLabel } from "@/lib/activities/sports";
import { activityLabel, isActivityType, isTerrain, TERRAINS } from "@/lib/activities/activity-type";
import { ActivityDetailsForm } from "@/components/activity/details-form";
import { lastBodyMass } from "@/lib/activities/queries";
import { loadDistance, loadPercent, pandolfEnergyKcal } from "@/lib/analytics/rucking";
import { formatSpeedKmh, usesPace } from "@/lib/activities/display";
import { formatDistance, formatDuration, formatLocalDateTime, formatPace } from "@/lib/format";
import { applyPrivacyZone } from "@/lib/share/privacy";
import { PlanCard } from "@/components/activity/plan-card";
import { LoggedWorkouts } from "@/components/workout/logged-workouts";
import { loadWorkoutsForActivity } from "@/lib/workout/logged-db";
import { getPlan, plansAround } from "@/lib/plan/queries";
import { planStatus } from "@/lib/plan/pairing";
import { CommentThread } from "@/components/activity/comment-thread";
import { listComments } from "@/lib/comments/queries";
import { commentCountLabel, type ActivityComment } from "@/lib/comments/comments";
import { addOwnerComment, deleteComment } from "@/app/(owner)/(performance)/activity/[id]/comment-actions";
import { addCoachComment } from "@/app/s/[token]/activity/[id]/actions";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Read-only mode for the shared link: no forms, GPS trimmed by the privacy zone. */
export type SharedMode = { token: string; base: string; privacyZoneM: number };

/**
 * Activity detail used by the owner page and the shared view. In shared mode it
 * renders nothing that writes and hides GPS points inside the privacy zone.
 */
export async function ActivityDetail({
  supabase,
  id,
  athleteName,
  shared,
}: {
  supabase: SupabaseClient;
  id: string;
  /** Whose activity it is (label of their comments). */
  athleteName: string;
  shared?: SharedMode;
}) {
  if (!UUID_RE.test(id)) notFound();

  const result = await getActivity(supabase, id);
  if (!result) notFound();
  const { activity: a, laps } = result;
  const localDay = localDate(a.start_time, a.timezone);
  // Everything below depends only on the activity row: fetch it all at once
  // instead of one round trip after another.
  const gymLike = ["strength", "other", "karate"].includes(activityCategory(a)) && !a.has_gps;
  const [extra, settingsVersions, bodyMassHint, plan, nearbyPlans, comments, logged] = await Promise.all([
    loadStreamsFile(supabase, a.streams_path),
    listSettings(supabase),
    a.body_mass_kg || shared ? Promise.resolve(null) : lastBodyMass(supabase),
    a.planned_workout_id ? getPlan(supabase, a.planned_workout_id) : Promise.resolve(null),
    plansAround(supabase, localDay),
    // Comments must never take the page down (e.g. before the table exists)
    listComments(supabase, a.id).catch((): ActivityComment[] | null => null),
    loadWorkoutsForActivity(supabase, { planned_workout_id: a.planned_workout_id, localDay, gymLike }),
  ]);

  // Zones valid on the day of the activity; fall back to the zones stored by the watch
  const m = computeActivityMetrics({ localDay, avg_speed: a.avg_speed, avg_hr: a.avg_hr, file: extra }, settingsVersions);
  const settings = settingsForDate(settingsVersions, localDay);
  const zoneBounds = settings?.zones.length
    ? settings.zones.map((z) => z.min)
    : extra?.garminTimeInZone?.zoneHighBoundaries.slice(0, 5) ?? null;
  const zoneSource = m.zone_source;
  const { trimp, hr_tss: tss, efficiency_factor: ef, decoupling_pct: decoupling, cardiac_drift_pct: drift } = m;
  const fmt1 = (v: number) => v.toLocaleString("cs-CZ", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const hrMetrics: { label: string; value: string; hint: string }[] = [
    ...(trimp != null ? [{ label: "TRIMP", value: Math.round(trimp).toString(), hint: "Banister, zátěž podle tepu a času" }] : []),
    ...(tss != null ? [{ label: "hrTSS", value: Math.round(tss).toString(), hint: "100 = hodina na prahu (LTHR)" }] : []),
    ...(ef != null ? [{ label: "Efficiency factor", value: fmt1(ef), hint: "m/min na úder, vyšší = lepší" }] : []),
    ...(decoupling != null
      ? [{ label: "Aerobní decoupling", value: `${fmt1(decoupling)} %`, hint: "pokles rychlost/tep v 2. polovině, pod 5 % = dobrá vytrvalost" }]
      : []),
    ...(drift != null ? [{ label: "Cardiac drift", value: `${fmt1(drift)} %`, hint: "nárůst průměrného tepu v 2. polovině" }] : []),
  ];

  const zoneSeconds = m.time_in_zones;

  // ~2000 points are plenty for a screen-wide chart and keep the page light
  const preview = extra ? downsampleStreams(extra.streams, 2000) : null;
  const series = preview ? buildChartSeries(preview, a.sport) : [];
  const visible =
    preview && shared && preview.lat && preview.lon
      ? { ...preview, ...applyPrivacyZone(preview.lat, preview.lon, shared.privacyZoneM) }
      : preview;
  const track = (visible && a.has_gps ? trackPoints(visible) : []).map((p, i, all) =>
    // never draw a line across a hidden stretch
    shared && i > 0 && p.idx - all[i - 1].idx > 1 ? { ...p, breakBefore: true } : p,
  );

  // Plan vs reality
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
  const status = plan ? planStatus(plan, [a], today) : null;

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

  const tiles: { label: string; value: string; icon: LucideIcon }[] = [
    { label: "Celkový čas", value: a.elapsed_s != null ? formatDuration(a.elapsed_s) : "–", icon: Timer },
    { label: "Čas v pohybu", value: a.moving_s != null ? formatDuration(a.moving_s) : "–", icon: Clock },
    ...(a.distance_m ? [{ label: "Vzdálenost", value: formatDistance(a.distance_m), icon: Route }] : []),
    ...(a.avg_speed ? [{ label: pace ? "Ø tempo" : "Ø rychlost", value: speed(a.avg_speed), icon: Gauge }] : []),
    ...(a.ascent_m
      ? [{ label: "Stoupání / klesání", value: `${Math.round(a.ascent_m)} / ${Math.round(a.descent_m ?? 0)} m`, icon: Mountain }]
      : []),
    ...(a.avg_hr ? [{ label: "Ø / max TF", value: `${a.avg_hr} / ${a.max_hr ?? "–"} bpm`, icon: HeartPulse }] : []),
    ...(a.avg_cadence ? [{ label: "Ø kadence", value: `${a.avg_cadence} ${pace ? "kroků/min" : "ot/min"}`, icon: Footprints }] : []),
    ...(a.calories ? [{ label: "Kalorie", value: `${a.calories} kcal`, icon: Flame }] : []),
    ...(a.te_aerobic != null
      ? [{ label: "Training Effect (aerob. / anaerob.)", value: `${a.te_aerobic.toFixed(1)} / ${(a.te_anaerobic ?? 0).toFixed(1)}`, icon: Zap }]
      : []),
  ];
  const category = activityCategory(a);
  const catColor = categoryColor(category);

  const hasGct = laps.some((l) => l.avg_gct_ms);

  // HR drop 60 s after each lap ends (useful after intervals)
  const recoveries = laps.map((l) =>
    extra && l.start_offset_s != null && l.elapsed_s != null
      ? hrRecovery(extra.streams.t, extra.streams.hr, l.start_offset_s + l.elapsed_s)
      : null,
  );
  const hasRecovery = recoveries.some((r) => r != null);

  // Best efforts
  const st = extra?.streams;
  const efforts: { label: string; value: string }[] = [];
  if (st && pace) {
    for (const [m, label] of [
      [400, "400 m"],
      [1000, "1 km"],
      [5000, "5 km"],
      [10000, "10 km"],
    ] as const) {
      const b = bestTimeForDistance(st.t, st.dist, m);
      if (b) efforts.push({ label, value: `${formatDuration(b.seconds)} (${formatPace(m / b.seconds)})` });
    }
  }
  if (st) {
    for (const [sec, label] of [
      [300, "5 min"],
      [1200, "20 min"],
    ] as const) {
      const sp = bestAverageOver(st.t, st.speed, sec);
      const h = bestAverageOver(st.t, st.hr, sec);
      if (sp && sp > 0.5) efforts.push({ label: `Nejrychlejších ${label}`, value: speed(sp) });
      if (h) efforts.push({ label: `Nejvyšší tep za ${label}`, value: `${Math.round(h)} bpm` });
    }
  }

  const lapHeaders = [
    "#",
    "Čas",
    "Vzdálenost",
    pace ? "Tempo" : "Rychlost",
    "Ø / max TF",
    "Kadence",
    "Stoupání",
    ...(hasGct ? ["GCT"] : []),
    ...(hasRecovery ? ["Zotavení 60 s"] : []),
  ];
  const lapRows = laps.map((l, i) => ({
    key: l.idx,
    start: l.start_offset_s,
    end: l.start_offset_s != null && l.elapsed_s != null ? l.start_offset_s + l.elapsed_s : null,
    cells: [
      String(l.idx + 1),
      l.elapsed_s != null ? formatDuration(l.elapsed_s) : "–",
      l.distance_m ? formatDistance(l.distance_m) : "–",
      speed(l.avg_speed),
      l.avg_hr ? `${l.avg_hr} / ${l.max_hr ?? "–"}` : "–",
      l.avg_cadence != null ? String(l.avg_cadence) : "–",
      l.ascent_m != null ? `${Math.round(l.ascent_m)} m` : "–",
      ...(hasGct ? [l.avg_gct_ms ? `${Math.round(l.avg_gct_ms)} ms` : "–"] : []),
      ...(hasRecovery ? [recoveries[i] != null ? `−${recoveries[i]} bpm` : "–"] : []),
    ],
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={shared ? `${shared.base}/calendar` : "/activities"}
          className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-1 text-sm transition-colors"
        >
          <ArrowLeft className="size-4" />
          {shared ? "Kalendář" : "Aktivity"}
        </Link>
        <span
          className="w-fit rounded-sm px-2.5 py-0.5 text-xs font-semibold"
          style={{ color: catColor, background: `color-mix(in oklch, ${catColor} 16%, transparent)` }}
        >
          {categoryLabel(category)}
        </span>
        <h1 className="font-display text-[2rem] leading-tight font-bold sm:text-4xl">{a.name ?? activityLabel(a, sportLabel)}</h1>
        <p className="text-muted-foreground text-sm">
          {activityLabel(a, sportLabel)} · {formatLocalDateTime(a.start_time, a.timezone)}
          {extra?.devices.length ? ` · ${extra.devices.join(", ")}` : ""}
          {extra?.isManual ? " · ručně zadaná aktivita" : ""}
        </p>
        {comments && (
          <a
            href="#komentare"
            className="text-muted-foreground hover:text-primary flex w-fit items-center gap-1 text-sm transition-colors"
          >
            <MessageCircle className="size-4" />
            {comments.length ? commentCountLabel(comments.length) : "Přidat komentář"}
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <StatTile key={t.label} label={t.label} value={t.value} icon={t.icon} />
        ))}
      </div>

      <PlanCard
        activityId={a.id}
        plan={plan}
        status={status}
        nearby={nearbyPlans}
        actual={{ elapsed_s: a.elapsed_s, distance_m: a.distance_m }}
        zoneSeconds={zoneSeconds}
        calendarHref={shared ? `${shared.base}/calendar` : "/calendar"}
        readOnly={Boolean(shared)}
      />

      <LoggedWorkouts workouts={logged} />

      {comments && (
        <Card id="komentare" className="scroll-mt-20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="text-muted-foreground size-4" aria-hidden />
              Komentáře
            </CardTitle>
          </CardHeader>
          <CardContent>
            {shared ? (
              <CommentThread comments={comments} viewer="coach" athleteName={athleteName} addAction={addCoachComment.bind(null, shared.token, a.id)} />
            ) : (
              <CommentThread
                comments={comments}
                viewer="owner"
                athleteName={athleteName}
                addAction={addOwnerComment.bind(null, a.id)}
                deleteAction={deleteComment.bind(null, a.id)}
              />
            )}
          </CardContent>
        </Card>
      )}

      {ruck && (
        <Card>
          <CardHeader>
            <CardTitle>Rucking</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Zátěž" value={`${a.load_kg!.toLocaleString("cs-CZ")} kg`} />
              <StatTile label="% tělesné váhy" value={ruck.pct != null ? `${Math.round(ruck.pct)} %` : "–"} />
              <StatTile
                label="Zátěž × vzdálenost"
                value={ruck.kgKm != null ? `${Math.round(ruck.kgKm).toLocaleString("cs-CZ")} kg·km` : "–"}
              />
              <StatTile label="Energie (Pandolf)" value={ruck.kcal != null ? `${Math.round(ruck.kcal)} kcal` : "–"} />
            </div>
            <p className="text-muted-foreground text-xs">
              Terén: {terrain?.label ?? "nevyplněno (počítá se jako asfalt)"}. Pandolfova rovnice odhaduje výdej energie z
              tělesné váhy, zátěže, rychlosti, sklonu a terénu; z kopce počítá jako po rovině.
            </p>
          </CardContent>
        </Card>
      )}

      <ExplorerProvider t={preview?.t ?? []}>
      <Card id="trasa" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>{track.length > 1 ? "Trasa a grafy" : "Grafy"}</CardTitle>
        </CardHeader>
        <CardContent>
          {preview && (series.length > 0 || track.length > 1) ? (
            <ActivityExplorer
              series={series}
              track={track}
              zoneBounds={zoneBounds}
              pace={pace}
              streams={{ t: preview.t, dist: preview.dist, hr: preview.hr, alt: preview.alt, cad: preview.cad, speed: preview.speed }}
            />
          ) : (
            <EmptyState title="Bez časových řad">
              {extra?.isManual ? "Ručně zadaná aktivita nemá záznam z hodinek." : "Soubor neobsahuje data pro grafy."}
            </EmptyState>
          )}
        </CardContent>
      </Card>

      {zoneSeconds && zoneBounds && (
        <Card>
          <CardHeader>
            <CardTitle>Tepové zóny a zátěž</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ZoneBars seconds={zoneSeconds} lowerBounds={zoneBounds} />
            {hrMetrics.length > 0 && (
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3 lg:grid-cols-5">
                {hrMetrics.map((m) => (
                  <StatTile key={m.label} label={m.label} value={m.value} hint={m.hint} />
                ))}
              </div>
            )}
            <p className="text-muted-foreground text-xs">
              {zoneSource === "settings" ? (
                <>Zóny z nastavení platného od {settings!.valid_from}.</>
              ) : shared ? (
                <>Zóny z hodinek.</>
              ) : (
                <>
                  Zóny z hodinek. Vlastní zóny nastavíš v{" "}
                  <Link href="/settings" className="underline">
                    Nastavení
                  </Link>
                  .
                </>
              )}
            </p>
          </CardContent>
        </Card>
      )}

      {efforts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Nejlepší úseky</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {efforts.map((e) => (
                <StatTile key={e.label} label={e.label} value={e.value} size="sm" />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {laps.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Kola</CardTitle>
            {preview && <CardDescription>Kliknutím na kolo ho zvýrazníš na mapě a v grafech.</CardDescription>}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <LapTable headers={lapHeaders} rows={lapRows} />
          </CardContent>
        </Card>
      )}
      </ExplorerProvider>

      {extra && extra.sets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Série</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap tabular-nums">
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
      {!shared && (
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
      )}
    </div>
  );
}

/** YYYY-MM-DD of the activity start in the athlete's local time. */
function localDate(isoUtc: string, offset: string | null): string {
  const m = offset?.match(/^([+-])(\d{2}):(\d{2})$/);
  const minutes = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 60;
  return new Date(new Date(isoUtc).getTime() + minutes * 60_000).toISOString().slice(0, 10);
}
