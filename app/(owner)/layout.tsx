import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/layout/brand";
import { BottomNav, MainNav } from "@/components/layout/main-nav";
import { SectionTabs } from "@/components/layout/section-tabs";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getOwnerCheck } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const check = await getOwnerCheck();

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/80 sticky top-0 z-20 border-b backdrop-blur-lg print:hidden">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
          <Brand href="/" />
          <MainNav />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="icon" aria-label="Odhlásit" title="Odhlásit">
                <LogOut />
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:pb-10 print:max-w-none print:p-0">
        {check.status === "owner" && (
          <>
            <SectionTabs />
            {children}
          </>
        )}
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
      {check.status === "owner" && <BottomNav />}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card mx-auto max-w-md rounded-xl border p-6">
      <h1 className="mb-2 text-lg font-semibold">{title}</h1>
      <p className="text-muted-foreground text-sm">{children}</p>
    </div>
  );
}
