"use client";

import { useActionState } from "react";
import { saveDisplayName, type ProfileState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** The name shown on comments and to the coach. */
export function NameForm({ name, email }: { name: string | null; email: string | null }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveDisplayName, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="display-name">Jméno</Label>
          <Input id="display-name" name="name" required maxLength={40} defaultValue={name ?? ""} className="w-56" />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Ukládám…" : "Uložit"}
        </Button>
      </div>
      {email && <p className="text-muted-foreground text-xs">Přihlašuješ se jako {email}.</p>}
      {state && <p className={`text-sm ${state.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{state.message}</p>}
    </form>
  );
}
