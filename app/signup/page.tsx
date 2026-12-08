import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TalonMark } from "@/components/layout/talon-mark";
import { normalizeInviteCode } from "@/lib/invites/invite";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Registrace" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { code } = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <TalonMark className="text-primary size-12" />
        <p className="font-display text-3xl leading-none font-bold tracking-[0.16em] uppercase">Talon</p>
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            <h1>Založit účet</h1>
          </CardTitle>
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
