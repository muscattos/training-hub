"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CircleUser,
  Dumbbell,
  LayoutDashboard,
  Crosshair,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { OWNER_SECTIONS, activeSection, type NavIcon, type NavSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";

// Icons by name, so server layouts can pass plain (serializable) sections.
const ICONS: Record<NavIcon, LucideIcon> = {
  today: Crosshair,
  calendar: CalendarDays,
  training: Dumbbell,
  performance: TrendingUp,
  profile: CircleUser,
  overview: LayoutDashboard,
  programs: Dumbbell,
};

function useActiveId(sections: NavSection[]) {
  return activeSection(sections, usePathname())?.id;
}

/** Header navigation (tablet and desktop): icon + label, the current section underlined in amber at the header's edge. */
export function MainNav({ sections = OWNER_SECTIONS }: { sections?: NavSection[] }) {
  const activeId = useActiveId(sections);
  return (
    <nav aria-label="Hlavní navigace" className="hidden h-full items-stretch gap-1 sm:flex">
      {sections.map((s) => {
        const active = s.id === activeId;
        const Icon = ICONS[s.icon];
        return (
          <Link
            key={s.id}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-2 px-2.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 lg:px-3.5",
              "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:transition-colors",
              "focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
              active
                ? "text-foreground after:bg-primary"
                : "text-muted-foreground hover:text-foreground after:bg-transparent",
            )}
          >
            <Icon className={cn("size-4", active && "text-primary")} aria-hidden />
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Bottom tab bar on phones, where the thumb is. */
export function BottomNav({ sections = OWNER_SECTIONS }: { sections?: NavSection[] }) {
  const activeId = useActiveId(sections);
  return (
    <nav
      aria-label="Hlavní navigace"
      className="bg-background fixed inset-x-0 bottom-0 z-20 border-t sm:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-md justify-around">
        {sections.map((s) => {
          const active = s.id === activeId;
          const Icon = ICONS[s.icon];
          return (
            <Link
              key={s.id}
              href={s.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "font-display relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[0.75rem] font-semibold tracking-[0.04em] uppercase transition-colors duration-150 active:bg-accent/60",
                "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {active && <span className="bg-primary absolute top-0 h-0.5 w-10" aria-hidden />}
              <Icon className={cn("size-5", active && "text-primary")} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              {s.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
