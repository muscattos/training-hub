"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OWNER_SECTIONS, activeSection, activeTab, type NavSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * Sub-tabs of the current section (e.g. Trénink: Programy · Jednotky · Cviky), taken from lib/navigation.ts.
 * Rendered by each section's layout; hidden on detail pages so a running workout gets the whole screen.
 * Underlined, not pills: they sit on the page like an index, the amber rule marks where you are.
 */
export function SectionTabs({ sections = OWNER_SECTIONS }: { sections?: NavSection[] }) {
  const pathname = usePathname();
  const section = activeSection(sections, pathname);
  const current = activeTab(section, pathname);
  if (!section?.tabs || !current) return null;
  return (
    <nav
      className="-mx-4 mb-6 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 print:hidden"
      aria-label={section.label}
    >
      <div className="flex w-max gap-5">
        {section.tabs.map((t) => {
          const active = t === current;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "font-display relative -mb-px flex min-h-11 items-center border-b-2 text-[0.95rem] font-semibold tracking-[0.02em] whitespace-nowrap transition-colors duration-150",
                "focus-visible:ring-ring rounded-t-sm focus-visible:ring-2 focus-visible:outline-none",
                active ? "border-primary text-foreground" : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
