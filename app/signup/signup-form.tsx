"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MIN_PASSWORD_LENGTH } from "@/lib/login/password";
import { signUp, type SignupState } from "./actions";

export function SignupForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signUp, { errors: {} });
  const v = state.values;
  const e = state.errors;

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field id="code" label="Kód z pozvánky" error={e.code}>
        <Input id="code" name="code" required autoCapitalize="characters" autoComplete="off" defaultValue={v?.code ?? code} key={`c${v?.code}`} />
      </Field>
      <Field id="name" label="Jméno" error={e.name}>
        <Input id="name" name="name" required autoComplete="given-name" maxLength={40} defaultValue={v?.name} key={`n${v?.name}`} />
      </Field>
      <Field id="email" label="E-mail" error={e.email}>
        <Input id="email" name="email" type="email" required autoComplete="username" defaultValue={v?.email} key={`e${v?.email}`} />
      </Field>
      <Field id="password" label={`Heslo (aspoň ${MIN_PASSWORD_LENGTH} znaků)`} error={e.password}>
        <Input id="password" name="password" type="password" required autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} />
      </Field>
      <Field id="confirm" label="Heslo znovu">
        <Input id="confirm" name="confirm" type="password" required autoComplete="new-password" />
      </Field>
      {state.message && <p className="text-destructive text-sm">{state.message}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Zakládám účet…" : "Založit účet"}
      </Button>
      <Link href="/login" className="text-muted-foreground hover:text-foreground text-center text-sm underline-offset-4 hover:underline">
        Už mám účet, přihlásit se
      </Link>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
