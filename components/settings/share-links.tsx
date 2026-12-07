"use client";

import { useActionState, useState, useTransition } from "react";
import { createShareLink, revokeShareLink, setSharePlanEditing, type ShareState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_PRIVACY_ZONE_M } from "@/lib/share/token";

export type ShareLinkRow = {
  token: string;
  created_at: string;
  revoked_at: string | null;
  privacy_zone_m: number;
  /** Missing before migration 20261207000000. */
  can_edit_plan?: boolean;
};

function dateText(iso: string) {
  return new Date(iso).toLocaleString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function ShareLinks({ links, origin }: { links: ShareLinkRow[]; origin: string }) {
  const [state, action, pending] = useActionState<ShareState, FormData>(createShareLink, null);
  const [revokeMsg, setRevokeMsg] = useState<ShareState>(null);
  const [revoking, startRevoke] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);
  const active = links.filter((l) => !l.revoked_at);
  const revoked = links.filter((l) => l.revoked_at);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {active.length === 0 ? (
        <p className="text-muted-foreground text-sm">Žádný aktivní odkaz. Vytvoř ho a pošli trenérovi.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {active.map((l) => {
            const url = `${origin}/s/${l.token}`;
            return (
              <li key={l.token} className="flex flex-col gap-2 rounded-lg border p-3">
                <code className="text-xs break-all">{url}</code>
                <div className="text-muted-foreground text-xs">
                  Vytvořeno {dateText(l.created_at)} · privacy zóna {l.privacy_zone_m} m ·{" "}
                  {l.can_edit_plan ? (
                    <span className="text-primary font-medium">trenér může upravovat plán</span>
                  ) : (
                    "jen pro čtení"
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => copy(url)}>
                    {copied === url ? "Zkopírováno" : "Kopírovat"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" asChild>
                    <a href={url} target="_blank" rel="noreferrer">
                      Otevřít
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={revoking}
                    onClick={() => startRevoke(async () => setRevokeMsg(await setSharePlanEditing(l.token, !l.can_edit_plan)))}
                  >
                    {l.can_edit_plan ? "Zakázat úpravy plánu" : "Povolit úpravy plánu"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={revoking}
                    onClick={() => startRevoke(async () => setRevokeMsg(await revokeShareLink(l.token)))}
                  >
                    Zrušit odkaz
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {revokeMsg && <p className={`text-sm ${revokeMsg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{revokeMsg.message}</p>}

      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="privacy_zone_m">Privacy zóna (m)</Label>
          <Input id="privacy_zone_m" name="privacy_zone_m" inputMode="numeric" defaultValue={DEFAULT_PRIVACY_ZONE_M} className="w-28" />
        </div>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" name="can_edit_plan" className="accent-primary size-4" />
          Trenér může upravovat plán
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Vytvářím…" : "Vytvořit nový odkaz"}
        </Button>
      </form>
      {state && <p className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</p>}
      <p className="text-muted-foreground text-xs">
        Odkaz ukáže přehled, kalendář a detail tréninků a trenér může psát komentáře. S právem úprav navíc v kalendáři přidá,
        upraví, přesune a smaže běhy a naimportuje plán z Excelu; jednotky programu a tvoje vlastní jednotky zůstanou jen pro
        čtení. Na mapě se skryje vše do zadané vzdálenosti od začátku a
        konce trasy. Když odkaz zrušíš, přestane okamžitě fungovat.
        {revoked.length > 0 && ` Zrušených odkazů: ${revoked.length}.`}
      </p>
    </div>
  );
}
