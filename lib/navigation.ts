/**
 * The app's map: main sections (bottom bar on phones, pills in the header) and the tabs inside each section.
 * This is the one place to change when a page is added, moved or renamed. Each section owns a route group
 * folder under app/(owner)/, e.g. section "training" = app/(owner)/(training)/.
 */

export type NavIcon = "today" | "calendar" | "training" | "performance" | "profile" | "overview" | "programs";

export type NavTab = { href: string; label: string };

export type NavSection = {
  id: string;
  href: string;
  label: string;
  icon: NavIcon;
  /** `href` matches only itself, not the pages under it (needed for "/" and the share root). */
  exact?: boolean;
  /** Other URL prefixes that belong to the section, so it stays highlighted on them. */
  match?: string[];
  /** Sub-tabs, shown on top of each tab's own page (not on detail pages like a running workout). */
  tabs?: NavTab[];
};

export const OWNER_SECTIONS: NavSection[] = [
  { id: "today", href: "/", label: "Dnes", icon: "today", exact: true, match: ["/checkin"] },
  { id: "plan", href: "/calendar", label: "Kalendář", icon: "calendar" },
  {
    id: "training",
    href: "/programs",
    label: "Trénink",
    icon: "training",
    match: ["/sessions", "/exercises"],
    tabs: [
      { href: "/programs", label: "Programy" },
      { href: "/sessions", label: "Jednotky" },
      { href: "/exercises", label: "Cviky" },
    ],
  },
  {
    id: "performance",
    href: "/performance",
    label: "Výkon",
    icon: "performance",
    match: ["/activities", "/activity"],
    tabs: [
      { href: "/performance", label: "Přehled" },
      { href: "/activities", label: "Aktivity" },
      { href: "/performance/strength", label: "Síla" },
      { href: "/performance/health", label: "Zdraví" },
    ],
  },
  { id: "profile", href: "/settings", label: "Profil", icon: "profile" },
];

/** Read-only view for the coach behind a share link. `base` is "/s/<token>". */
export function sharedSections(base: string): NavSection[] {
  return [
    {
      id: "performance",
      href: base,
      label: "Přehled",
      icon: "overview",
      exact: true,
      match: [`${base}/activity`, `${base}/strength`, `${base}/health`],
      tabs: [
        { href: base, label: "Přehled" },
        { href: `${base}/strength`, label: "Síla" },
        { href: `${base}/health`, label: "Zdraví" },
      ],
    },
    { id: "plan", href: `${base}/calendar`, label: "Kalendář", icon: "calendar" },
    { id: "program", href: `${base}/program`, label: "Program", icon: "programs" },
  ];
}

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** The section a URL belongs to (highlighted in the navigation). */
export function activeSection(sections: NavSection[], pathname: string): NavSection | undefined {
  return sections.find(
    (s) => (s.exact ? pathname === s.href : under(pathname, s.href)) || (s.match ?? []).some((p) => under(pathname, p)),
  );
}

/** The sub-tab whose page this exactly is, or undefined on detail pages (where the tabs are hidden). */
export function activeTab(section: NavSection | undefined, pathname: string): NavTab | undefined {
  return section?.tabs?.find((t) => t.href === pathname);
}
