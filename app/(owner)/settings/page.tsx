import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PhysiologyForm } from "@/components/settings/physiology-form";
import { listSettings } from "@/lib/settings/queries";
import { createClient } from "@/lib/supabase/server";
import { formatLocalDateTime } from "@/lib/format";

const MODEL_SHORT = { hrmax: "%HRmax", hrr: "%HRR", lthr: "%LTHR" } as const;

function paceText(s: number | null) {
  if (!s) return "–";
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default async function SettingsPage() {
  const supabase = await createClient();
  const versions = await listSettings(supabase);
  const current = versions[0];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Nastavení</h1>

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
