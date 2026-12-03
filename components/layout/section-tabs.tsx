"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OWNER_SECTIONS, activeSection, activeTab, type NavSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * Sub-tabs of the current section (e.g. Trénink: Programy · Jednotky · Cviky), taken from lib/navigation.ts.
 * Rendered by each section's layout; hidden on detail pages so a running workout gets the whole screen.
 */
export function SectionTabs({ sections = OWNER_SECTIONS }: { sections?: NavSection[] }) {
  const pathname = usePathname();
  const section = activeSection(sections, pathname);
  const current = activeTab(section, pathname);
  if (!section?.tabs || !current) return null;
  return (
    <nav className="bg-muted mb-6 inline-flex w-fit gap-0.5 rounded-full p-0.5 print:hidden" aria-label={section.label}>
      {section.tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t === current ? "page" : undefined}
          className={cn(
            "rounded-full px-3.5 py-1 text-sm font-medium transition-colors",
            t === current ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
