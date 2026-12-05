"use client";

import { useActionState, useState, useTransition } from "react";
import { connectGarmin, disconnectGarmin, type GarminActionState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GarminConnection } from "@/lib/garmin/connections-db";

/** Official page in Garmin Connect where a user creates their Personal API key. */
const KEY_PAGE = "https://connect.garmin.com/app/settings/personalApiToken";

function dateText(iso: string) {
  return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleString("cs-CZ", {
    timeZone: "Europe/Prague",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    ...(iso.length === 10 ? {} : { hour: "2-digit", minute: "2-digit" }),
  });
}

function Result({ state }: { state: GarminActionState }) {
  if (!state) return null;
  return <p className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</p>;
}

/** Connect your own Garmin: paste a Personal API key once, the hourly sync does the rest. */
export function GarminConnect({ connection, today }: { connection: GarminConnection | null; today: string }) {
  const [state, action, pending] = useActionState(connectGarmin, null);
  const [disc, setDisc] = useState<GarminActionState>(null);
  const [disconnecting, startDisconnect] = useTransition();
  const [replacing, setReplacing] = useState(false);
  const saved = connection?.source === "saved";
  const expiresSoon = connection?.expires_on && connection.expires_on <= addDaysIso(today, 14);

  return (
    <div className="flex flex-col gap-3">
      {connection && (
        <div className="flex flex-col gap-1 rounded-lg border p-3 text-sm">
          <div className="font-medium">
            {connection.source === "env" ? "Propojeno klíčem z nastavení serveru (Vercel)" : `Propojeno, klíč …${connection.hint ?? ""}`}
          </div>
          {connection.expires_on && (
            <div className={expiresSoon ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}>
              Klíč platí do {dateText(connection.expires_on)}
              {expiresSoon && " – brzy vyprší, vytvoř v Garminu nový a vlož ho sem."}
            </div>
          )}
          {connection.last_sync_at && (
            <div className="text-muted-foreground">
              Poslední automatická synchronizace {dateText(connection.last_sync_at)}: {connection.last_status === "ok" ? "OK" : "chyba"}
            </div>
          )}
          {connection.last_status === "error" && connection.last_error && <div className="text-destructive text-xs">{connection.last_error}</div>}
          {!connection.readable && <div className="text-destructive">Uložený klíč nejde přečíst. Vlož ho prosím znovu.</div>}
        </div>
      )}

      {(!connection || replacing || !connection.readable) && (
        <form action={action} className="flex flex-col gap-3">
          <ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
            <li>
              Otevři{" "}
              <a href={KEY_PAGE} target="_blank" rel="noreferrer" className="text-primary underline">
                Garmin Connect → Personal API key
              </a>{" "}
              a přihlas se svým Garmin účtem (jde to i v mobilu v prohlížeči).
            </li>
            <li>Vytvoř klíč s platností 365 dní a zkopíruj ho. Garmin ho ukáže jen jednou.</li>
            <li>Vlož ho sem. Před uložením ověřím, že ho Garmin přijme; uloží se zašifrovaně.</li>
          </ol>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="garmin-key">Klíč Garmin Personal API</Label>
            <Input id="garmin-key" name="key" type="password" autoComplete="off" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="garmin-expires">Platí do (nepovinné, připomenu obnovení)</Label>
            <Input id="garmin-expires" name="expires_on" type="date" min={today} className="w-44" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Ověřuji…" : "Propojit Garmin"}
            </Button>
            {replacing && (
              <Button type="button" variant="ghost" onClick={() => setReplacing(false)}>
                Zrušit
              </Button>
            )}
          </div>
        </form>
      )}
      <Result state={state} />

      {connection?.readable && !replacing && (
        <div className="flex flex-wrap gap-2">
          {/* Also for the server (Vercel) key: a key saved here takes precedence over it. */}
          <Button type="button" size="sm" variant="outline" onClick={() => setReplacing(true)}>
            Vložit nový klíč
          </Button>
          {saved && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disconnecting}
              onClick={() => startDisconnect(async () => setDisc(await disconnectGarmin()))}
            >
              Odpojit Garmin
            </Button>
          )}
        </div>
      )}
      <Result state={disc} />
    </div>
  );
}

function addDaysIso(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
