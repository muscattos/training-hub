"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ClipboardList, CalendarDays, Dumbbell, LayoutDashboard, Settings, Sunrise, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Icons by name, so server layouts can pass plain (serializable) nav items.
const ICONS = {
  overview: LayoutDashboard,
  checkin: Sunrise,
  calendar: CalendarDays,
  activities: Activity,
  programs: Dumbbell,
  exercises: ClipboardList,
  settings: Settings,
} satisfies Record<
  string,
  LucideIcon
>;

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export const OWNER_NAV: NavItem[] = [
  { href: "/", label: "Přehled", icon: "overview", exact: true },
  { href: "/checkin", label: "Check-in", icon: "checkin" },
  { href: "/calendar", label: "Kalendář", icon: "calendar" },
  { href: "/activities", label: "Aktivity", icon: "activities" },
  { href: "/programs", label: "Programy", icon: "programs" },
  { href: "/sessions", label: "Trénink", icon: "exercises" },
  { href: "/settings", label: "Nastavení", icon: "settings" },
];

function useActive() {
  const pathname = usePathname();
  // the activity detail belongs to "Aktivity"
  return (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname.startsWith(item.href) ||
        (item.href.endsWith("/activities") && pathname.includes("/activity/")) ||
        // the exercise library is the second tab of "Trénink"
        (item.href === "/sessions" && pathname.startsWith("/exercises"));
}

/** Pill navigation in the header (tablet and desktop). */
export function MainNav({ items = OWNER_NAV }: { items?: NavItem[] }) {
  const isActive = useActive();
  return (
    <nav className="hidden items-center gap-1 sm:flex">
      {items.map((item) => {
        const active = isActive(item);
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-all",
              active
                ? "bg-primary/15 text-primary ring-primary/30 ring-1"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Bottom tab bar on phones, where the thumb is. */
export function BottomNav({ items = OWNER_NAV }: { items?: NavItem[] }) {
  const isActive = useActive();
  return (
    <nav
      className="bg-background/85 fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-lg sm:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex max-w-md justify-around">
        {items.map((item) => {
          const active = isActive(item);
          const Icon = ICONS[item.icon];
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              {active && <span className="bg-primary absolute top-0 h-0.5 w-8 rounded-full" />}
              <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
