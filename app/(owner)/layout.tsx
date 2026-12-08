import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/layout/brand";
import { BottomNav, MainNav } from "@/components/layout/main-nav";
import { SectionTabs } from "@/components/layout/section-tabs";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { getAccess } from "@/lib/auth";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const check = await getAccess();

  return (
    <div className="flex flex-1 flex-col">
      <a href="#obsah" className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Přeskočit na obsah
      </a>
      <header className="bg-background sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-stretch justify-between gap-4 px-4">
          <div className="flex items-center">
            <Brand href="/" />
          </div>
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

      <main id="obsah" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 outline-none sm:pb-10 print:max-w-none print:p-0">
        {check.status === "ok" && (
          <>
            <SectionTabs />
            {children}
          </>
        )}
        {check.status === "db_not_ready" && (
          <Notice title="Databáze ještě není nastavená">
            Spusť migraci <code>supabase/migrations/…_init.sql</code> v Supabase → SQL Editor.
            <span className="mt-2 block text-xs opacity-70">Detail: {check.error}</span>
          </Notice>
        )}
      </main>
      {check.status === "ok" && <BottomNav />}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card notch mx-auto max-w-md rounded-lg border p-6">
      <h1 className="font-display mb-2 text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground text-sm">{children}</p>
    </div>
  );
}
