"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CircleUser,
  Dumbbell,
  LayoutDashboard,
  Sunrise,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { OWNER_SECTIONS, activeSection, type NavIcon, type NavSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";

// Icons by name, so server layouts can pass plain (serializable) sections.
const ICONS: Record<NavIcon, LucideIcon> = {
  today: Sunrise,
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

/** Pill navigation in the header (tablet and desktop). */
export function MainNav({ sections = OWNER_SECTIONS }: { sections?: NavSection[] }) {
  const activeId = useActiveId(sections);
  return (
    <nav className="hidden items-center gap-1 sm:flex">
      {sections.map((s) => {
        const active = s.id === activeId;
        const Icon = ICONS[s.icon];
        return (
          <Link
            key={s.id}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-all",
              active
                ? "bg-primary/15 text-primary ring-primary/30 ring-1"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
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
      className="bg-background/85 fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-lg sm:hidden print:hidden"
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
                "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              {active && <span className="bg-primary absolute top-0 h-0.5 w-8 rounded-full" />}
              <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
              {s.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
