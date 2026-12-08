import type { Metadata } from "next";
import { CalendarCog, Eye } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { BottomNav, MainNav } from "@/components/layout/main-nav";
import { SectionTabs } from "@/components/layout/section-tabs";
import { sharedSections } from "@/lib/navigation";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { requireShare } from "@/lib/share/resolve";

// Secret link: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = {
  title: { absolute: "Talon – sdílený přehled" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedLayout({ children, params }: LayoutProps<"/s/[token]">) {
  const { token } = await params;
  const { base, canEditPlan } = await requireShare(token);
  const sections = sharedSections(base);

  return (
    <div className="flex flex-1 flex-col">
      <a href="#obsah" className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Přeskočit na obsah
      </a>
      <header className="bg-background sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-stretch justify-between gap-4 px-4">
          <div className="flex items-center">
            <Brand href={base} />
          </div>
          <MainNav sections={sections} />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground hidden items-center gap-1.5 rounded-sm border px-2 py-1 text-xs font-semibold lg:flex">
              {canEditPlan ? (
                <>
                  <CalendarCog className="size-3.5" aria-hidden /> můžeš upravovat plán
                </>
              ) : (
                <>
                  <Eye className="size-3.5" aria-hidden /> jen pro čtení
                </>
              )}
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="obsah" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 outline-none sm:pb-10">
        <SectionTabs sections={sections} />
        {children}
      </main>
      <BottomNav sections={sections} />
    </div>
  );
}
