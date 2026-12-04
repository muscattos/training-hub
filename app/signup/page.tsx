import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Brand } from "@/components/layout/brand";
import { normalizeInviteCode } from "@/lib/invites/invite";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Registrace · Training Hub" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { code } = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Brand href="/login" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Založit účet</CardTitle>
          <CardDescription>
            Registrace je na pozvánku. Tvoje data vidíš jen ty; trenérovi je můžeš ukázat odkazem jen pro čtení.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignupForm code={typeof code === "string" ? normalizeInviteCode(code).slice(0, 32) : ""} />
        </CardContent>
      </Card>
    </main>
  );
}
