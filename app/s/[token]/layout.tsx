import type { Metadata } from "next";
import { Eye } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { BottomNav, MainNav, type NavItem } from "@/components/layout/main-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { requireShare } from "@/lib/share/resolve";

// Secret link: keep it out of search engines and out of Referer headers.
export const metadata: Metadata = {
  title: "Training Hub – sdílený přehled",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedLayout({ children, params }: LayoutProps<"/s/[token]">) {
  const { token } = await params;
  const { base } = await requireShare(token);
  const nav: NavItem[] = [
    { href: base, label: "Přehled", icon: "overview", exact: true },
    { href: `${base}/calendar`, label: "Kalendář", icon: "calendar" },
    { href: `${base}/program`, label: "Program", icon: "programs" },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/80 sticky top-0 z-20 border-b backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
          <Brand href={base} />
          <MainNav items={nav} />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground bg-muted hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs sm:flex">
              <Eye className="size-3.5" /> jen pro čtení
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:pb-10">{children}</main>
      <BottomNav items={nav} />
    </div>
  );
}
