import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Brand } from "@/components/layout/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Přihlášení · Training Hub" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Brand href="/login" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Přihlášení</CardTitle>
          <CardDescription>Prohlížeč si heslo zapamatuje, takže příště stačí jedno ťuknutí.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm callbackError={Boolean(error)} />
        </CardContent>
      </Card>
    </main>
  );
}
