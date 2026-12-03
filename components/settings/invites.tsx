"use client";

import { useActionState, useState, useTransition } from "react";
import { createInvite, deleteInvite, type InviteState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatInviteCode } from "@/lib/invites/invite";

export type InviteRow = { code: string; note: string | null; uses: number; max_uses: number; expires_at: string | null; created_at: string };

function dateText(iso: string) {
  return new Date(iso).toLocaleDateString("cs-CZ", { timeZone: "Europe/Prague", day: "numeric", month: "numeric" });
}

/** Owner's invites: create a code, copy the sign-up link, see whether it was used. */
export function Invites({ invites, origin, now }: { invites: InviteRow[]; origin: string; now: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(createInvite, null);
  const [msg, setMsg] = useState<InviteState>(null);
  const [deleting, startDelete] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {invites.length > 0 && (
        <ul className="flex flex-col gap-3">
          {invites.map((i) => {
            const url = `${origin}/signup?code=${i.code}`;
            const used = i.uses >= i.max_uses;
            const expired = !used && i.expires_at != null && i.expires_at < now;
            const status = used ? "použitá" : expired ? "vypršela" : i.expires_at ? `platí do ${dateText(i.expires_at)}` : "platí";
            return (
              <li key={i.code} className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <code className="text-base font-semibold tracking-wider">{formatInviteCode(i.code)}</code>
                  <span className={`text-xs ${used || expired ? "text-muted-foreground" : "text-emerald-600 dark:text-emerald-400"}`}>{status}</span>
                </div>
                {i.note && <div className="text-muted-foreground text-xs">Pro: {i.note}</div>}
                <div className="flex flex-wrap gap-2">
                  {!used && !expired && (
                    <Button type="button" size="sm" variant="outline" onClick={() => copy(url)}>
                      {copied === url ? "Odkaz zkopírován" : "Kopírovat odkaz"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={deleting}
                    onClick={() => startDelete(async () => setMsg(await deleteInvite(i.code)))}
                  >
                    Smazat
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {msg && !msg.ok && <p className="text-destructive text-sm">{msg.message}</p>}

      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invite-note">Pro koho (nepovinné)</Label>
          <Input id="invite-note" name="note" maxLength={100} placeholder="např. Tomáš" className="w-48" />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Vytvářím…" : "Vytvořit pozvánku"}
        </Button>
      </form>
      {state && <p className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</p>}
      <p className="text-muted-foreground text-xs">
        Pozvánka platí 14 dní pro jeden účet. Kamarád otevře odkaz, vyplní jméno, e-mail a heslo a hned se přihlásí. Jeho data vidí jen on,
        ty je neuvidíš (a on tvoje taky ne). Garmin synchronizace zůstává jen u tvého účtu, ostatní nahrávají FIT soubory.
      </p>
    </div>
  );
}
