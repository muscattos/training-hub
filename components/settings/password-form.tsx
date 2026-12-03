"use client";

import { useActionState } from "react";
import { setPasswordAction, type PasswordState } from "@/app/(owner)/(profile)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH } from "@/lib/login/password";

export function PasswordForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(setPasswordAction, null);

  return (
    <form action={action} className="flex max-w-sm flex-col gap-4">
      {/* Lets the browser's password manager store the password under the right account. */}
      <input type="email" name="username" autoComplete="username" defaultValue={email ?? ""} hidden readOnly />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new_password">Nové heslo</Label>
        <Input
          id="new_password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm_password">Heslo znovu</Label>
        <Input id="confirm_password" name="confirm" type="password" autoComplete="new-password" required />
      </div>
      {state && <p className={state.ok ? "text-primary text-sm" : "text-destructive text-sm"}>{state.message}</p>}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Ukládám…" : "Uložit heslo"}
      </Button>
    </form>
  );
}
