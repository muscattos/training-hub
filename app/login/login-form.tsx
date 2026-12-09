"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink, signInWithPassword, type LoginState } from "./actions";

const initialState: LoginState = { status: "idle" };

export function LoginForm({ callbackError }: { callbackError?: boolean }) {
  // A broken magic link most likely means the user wants a new one.
  const [mode, setMode] = useState<"password" | "link">(callbackError ? "link" : "password");

  return mode === "password" ? (
    <PasswordForm onUseLink={() => setMode("link")} />
  ) : (
    <MagicLinkForm callbackError={callbackError} onUsePassword={() => setMode("password")} />
  );
}

function PasswordForm({ onUseLink }: { onUseLink: () => void }) {
  const [state, formAction, pending] = useActionState(signInWithPassword, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          key={state.email}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Heslo</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.status === "error" && <p className="text-destructive text-sm">{state.message}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Přihlašuji…" : "Přihlásit se"}
      </Button>
      <button
        type="button"
        onClick={onUseLink}
        className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
      >
        Nemám heslo, pošlete mi odkaz na e-mail
      </button>
      <p className="text-muted-foreground text-center text-xs">
        Zapomenuté heslo? Napiš tomu, kdo ti poslal pozvánku: vytvoří ti odkaz pro nastavení nového hesla.
      </p>
      <Link
        href="/signup"
        className="text-muted-foreground hover:text-foreground text-center text-sm underline-offset-4 hover:underline"
      >
        Mám pozvánku, založit účet
      </Link>
    </form>
  );
}

function MagicLinkForm({ callbackError, onUsePassword }: { callbackError?: boolean; onUsePassword: () => void }) {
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
      <button
        type="button"
        onClick={onUsePassword}
        className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
      >
        Přihlásit se heslem
      </button>
    </form>
  );
}
