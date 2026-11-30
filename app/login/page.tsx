import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Přihlášení · Training Hub" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Training Hub</CardTitle>
          <CardDescription>Přihlášení bez hesla: pošleme ti odkaz na e-mail.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm callbackError={Boolean(error)} />
        </CardContent>
      </Card>
    </main>
  );
}
