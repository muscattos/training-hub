import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TalonMark } from "@/components/layout/talon-mark";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Přihlášení" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <TalonMark className="text-primary size-14" />
        <p className="font-display text-4xl leading-none font-bold tracking-[0.16em] uppercase">Talon</p>
        <p className="text-muted-foreground text-sm">Každý trénink se počítá.</p>
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            <h1>Přihlášení</h1>
          </CardTitle>
          <CardDescription>Prohlížeč si heslo zapamatuje, takže příště stačí jedno ťuknutí.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm callbackError={Boolean(error)} />
        </CardContent>
      </Card>
    </main>
  );
}
