"use client";

import { useActionState, useState } from "react";
import { createRecoveryLink, type RecoveryLinkState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Owner: one-time link for a friend who forgot the password. */
export function RecoveryLink() {
  const [state, action, pending] = useActionState<RecoveryLinkState, FormData>(createRecoveryLink, null);
  const [copied, setCopied] = useState(false);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <form action={action} onSubmit={() => setCopied(false)} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="recovery-email">E-mail kamaráda</Label>
          <Input id="recovery-email" name="email" type="email" required maxLength={200} placeholder="kamarad@email.cz" className="w-64" />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Vytvářím…" : "Vytvořit odkaz"}
        </Button>
      </form>
      {state && !state.ok && <p className="text-destructive text-sm">{state.message}</p>}
      {state?.ok && (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <p className="text-sm">
            Odkaz pro <strong>{state.email}</strong> je připravený. Pošli mu ho třeba zprávou. Po otevření se přihlásí a v Profilu si nastaví nové heslo.
          </p>
          <Button type="button" size="sm" onClick={() => copy(state.link)} className="self-start">
            {copied ? "Odkaz zkopírován" : "Kopírovat odkaz"}
          </Button>
        </div>
      )}
      <p className="text-muted-foreground text-xs">
        Odkaz jde použít jen jednou a brzy vyprší (výchozí 1 hodina). E-mail od Supabase kamarádům nedojde, proto obnova hesla jde přes tebe.
      </p>
    </div>
  );
}
