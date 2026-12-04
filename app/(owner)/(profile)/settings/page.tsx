import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PhysiologyForm } from "@/components/settings/physiology-form";
import { GarminSync } from "@/components/settings/garmin-sync";
import { MetricsRecompute } from "@/components/settings/metrics-recompute";
import { ShareLinks, type ShareLinkRow } from "@/components/settings/share-links";
import { PasswordForm } from "@/components/settings/password-form";
import { Invites, type InviteRow } from "@/components/settings/invites";
import { NameForm } from "@/components/settings/name-form";
import Link from "next/link";
import { getAccess } from "@/lib/auth";
import { headers } from "next/headers";
import { listSettings } from "@/lib/settings/queries";
import { createClient } from "@/lib/supabase/server";
import { formatLocalDateTime } from "@/lib/format";

// Garmin sync can download and parse several FIT files in one request.
export const maxDuration = 60;

const SYNC_STATUS = { running: "běží", ok: "OK", error: "chyba" } as const;

const MODEL_SHORT = { hrmax: "%HRmax", hrr: "%HRR", lthr: "%LTHR" } as const;

function paceText(s: number | null) {
  if (!s) return "–";
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const supabase = await createClient();
  const access = await getAccess();
  const isOwner = access.status === "ok" && access.isOwner;
  const { welcome } = await searchParams;
  // Independent queries: one round trip instead of several in a row
  const [versions, { data: syncRuns }, { count: activityCount }, { count: metricsCount }, { data: shareLinks }, { data: invites }] =
    await Promise.all([
      listSettings(supabase),
      supabase
        .from("sync_log")
        .select("id, started_at, status, new_activities, error")
        .order("started_at", { ascending: false })
        .limit(5),
      supabase.from("activities").select("id", { count: "exact", head: true }),
      supabase.from("activity_metrics").select("activity_id", { count: "exact", head: true }),
      supabase.from("share_links").select("token, created_at, revoked_at, privacy_zone_m").order("created_at", { ascending: false }),
      isOwner
        ? supabase.from("invites").select("code, note, uses, max_uses, expires_at, created_at").order("created_at", { ascending: false }).limit(20)
        : Promise.resolve({ data: null }),
    ]);
  const current = versions[0];
  const hasGarminKey = Boolean(process.env.GARMIN_API_KEY?.trim());
  const missingMetrics = Math.max(0, (activityCount ?? 0) - (metricsCount ?? 0));
  const email = access.status === "ok" ? access.email : null;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Profil a nastavení</h1>

      {welcome && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle>Vítej v Training Hubu!</CardTitle>
            <CardDescription>
              Na začátek vyplň níže tepovou frekvenci (max. a klidovou), ať sedí tepové zóny. Pak můžeš nahrát tréninky z hodinek jako FIT
              soubory v <Link href="/activities" className="underline">Výkon → Aktivity</Link>, poskládat si jednotku v{" "}
              <Link href="/sessions" className="underline">Trénink → Jednotky</Link> a ráno vyplnit, jak se cítíš, na stránce Dnes.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Účet</CardTitle>
          <CardDescription>Jméno se ukazuje u tvých komentářů a trenérovi ve sdíleném pohledu.</CardDescription>
        </CardHeader>
        <CardContent>
          <NameForm name={access.status === "ok" ? access.name : null} email={email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fyziologie a tepové zóny</CardTitle>
          <CardDescription>
            Hodnoty se ukládají jako verze s datem platnosti. Každý trénink se vyhodnotí se zónami platnými v den tréninku.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PhysiologyForm
            defaults={{
              hrMax: current?.hr_max ?? null,
              hrRest: current?.hr_rest ?? null,
              lthr: current?.lthr ?? null,
              pace: paceText(current?.threshold_pace_s_per_km ?? null).replace("–", ""),
              model: current?.zone_model ?? "hrr",
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Přihlášení</CardTitle>
          <CardDescription>
            S heslem se přihlásíš bez čekání na e-mail. Prohlížeč (nebo správce hesel v telefonu) ho vyplní za tebe.
            Odkaz na e-mail zůstává jako záloha.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm email={email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sdílení</CardTitle>
          <CardDescription>Odkaz jen pro čtení pro trenéra, bez přihlášení.</CardDescription>
        </CardHeader>
        <CardContent>
          <ShareLinks links={(shareLinks ?? []) as ShareLinkRow[]} origin={origin} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Zátěž a metriky</CardTitle>
          <CardDescription>TRIMP, hrTSS a čas v zónách pro přehled (fitness, únava, forma).</CardDescription>
        </CardHeader>
        <CardContent>
          <MetricsRecompute missing={missingMetrics} />
        </CardContent>
      </Card>

      {isOwner ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Garmin</CardTitle>
              <CardDescription>
                {hasGarminKey
                  ? "Klíč Garmin Personal API je nastavený na serveru. Synchronizace stáhne nové aktivity (max. 10 na jedno kliknutí)."
                  : "Klíč Garmin Personal API zatím není nastavený. Přidej GARMIN_API_KEY do Vercel env a znovu nasaď."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <GarminSync hasKey={hasGarminKey} />
              {syncRuns && syncRuns.length > 0 && (
                <table className="w-full text-sm tabular-nums">
                  <thead className="text-muted-foreground text-left text-xs">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Spuštěno</th>
                      <th className="py-1 pr-3 font-medium">Stav</th>
                      <th className="py-1 pr-3 text-right font-medium">Nové</th>
                      <th className="py-1 font-medium">Chyba</th>
                    </tr>
                  </thead>
                  <tbody>
                    {syncRuns.map((r) => (
                      <tr key={r.id} className="border-t align-top">
                        <td className="py-1 pr-3 whitespace-nowrap">{formatLocalDateTime(r.started_at, null)}</td>
                        <td className="py-1 pr-3">{SYNC_STATUS[r.status as keyof typeof SYNC_STATUS] ?? r.status}</td>
                        <td className="py-1 pr-3 text-right">{r.new_activities}</td>
                        <td className="text-muted-foreground max-w-md truncate py-1" title={r.error ?? undefined}>
                          {r.error ?? ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pozvánky</CardTitle>
              <CardDescription>Účet pro kamaráda: každý má svoje data, nikdo nevidí cizí.</CardDescription>
            </CardHeader>
            <CardContent>
              <Invites invites={(invites ?? []) as InviteRow[]} origin={origin} now={new Date().toISOString()} />
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Tréninky z hodinek</CardTitle>
            <CardDescription>
              Automatické stahování z Garminu je propojené jen s účtem majitele aplikace. Své tréninky nahraješ jako FIT soubory v{" "}
              <Link href="/activities" className="underline">Výkon → Aktivity</Link> (v Garmin Connect: aktivita → ⚙ → Export Original).
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {versions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historie verzí</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="py-1 pr-3 font-medium">Platí od</th>
                  <th className="py-1 pr-3 font-medium">Model</th>
                  <th className="py-1 pr-3 text-right font-medium">HRmax</th>
                  <th className="py-1 pr-3 text-right font-medium">Klid</th>
                  <th className="py-1 pr-3 text-right font-medium">LTHR</th>
                  <th className="py-1 pr-3 text-right font-medium">Práh. tempo</th>
                  <th className="py-1 font-medium">Zóny (dolní hranice Z1–Z5)</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.id} className="border-t">
                    <td className="py-1 pr-3">{formatLocalDateTime(`${v.valid_from}T12:00:00Z`, null, { withTime: false })}</td>
                    <td className="py-1 pr-3">{MODEL_SHORT[v.zone_model]}</td>
                    <td className="py-1 pr-3 text-right">{v.hr_max ?? "–"}</td>
                    <td className="py-1 pr-3 text-right">{v.hr_rest ?? "–"}</td>
                    <td className="py-1 pr-3 text-right">{v.lthr ?? "–"}</td>
                    <td className="py-1 pr-3 text-right">{paceText(v.threshold_pace_s_per_km)}</td>
                    <td className="py-1">{v.zones.map((z) => z.min).join(" / ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
