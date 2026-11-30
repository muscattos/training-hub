import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MainNav } from "@/components/layout/main-nav";
import { getOwnerCheck } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const check = await getOwnerCheck();

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/95 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="font-semibold tracking-tight">
              Training Hub
            </Link>
            <form action="/auth/signout" method="post" className="sm:hidden">
              <Button type="submit" variant="ghost" size="sm">
                Odhlásit
              </Button>
            </form>
          </div>
          <MainNav />
          <form action="/auth/signout" method="post" className="hidden sm:block">
            <Button type="submit" variant="ghost" size="sm">
              Odhlásit
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {check.status === "owner" && children}
        {check.status === "not_owner" && (
          <Notice title="Nemáš přístup">
            Účet {check.email} není vlastníkem této aplikace.
          </Notice>
        )}
        {check.status === "db_not_ready" && (
          <Notice title="Databáze ještě není nastavená">
            Spusť migraci <code>supabase/migrations/…_init.sql</code> v Supabase → SQL Editor.
            <span className="mt-2 block text-xs opacity-70">Detail: {check.error}</span>
          </Notice>
        )}
      </main>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-lg border p-6">
      <h1 className="mb-2 text-lg font-semibold">{title}</h1>
      <p className="text-muted-foreground text-sm">{children}</p>
    </div>
  );
}
