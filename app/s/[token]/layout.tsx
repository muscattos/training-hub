import type { Metadata } from "next";
import Link from "next/link";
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

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/95 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href={base} className="font-semibold tracking-tight">
            Training Hub
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href={base} className="hover:underline">
              Přehled
            </Link>
            <Link href={`${base}/calendar`} className="hover:underline">
              Kalendář
            </Link>
            <span className="text-muted-foreground hidden text-xs sm:inline">jen pro čtení</span>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
