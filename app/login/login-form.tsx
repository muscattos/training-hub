"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink, type LoginState } from "./actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm({ callbackError }: { callbackError?: boolean }) {
  const [state, formAction, pending] = useActionState(sendMagicLink, initialState);

  if (state.status === "sent") {
    return (
      <p className="text-sm">
        Pokud je e-mail registrovaný, poslali jsme ti přihlašovací odkaz. Otevři ho{" "}
        <strong>ve stejném prohlížeči</strong>, ve kterém jsi teď.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.email} key={state.email} />
      </div>
      {state.status === "error" && <p className="text-destructive text-sm">{state.message}</p>}
      {callbackError && state.status === "idle" && (
        <p className="text-destructive text-sm">
          Přihlašovací odkaz je neplatný nebo vypršel. Pošli si nový.
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Odesílám…" : "Poslat přihlašovací odkaz"}
      </Button>
    </form>
  );
}
