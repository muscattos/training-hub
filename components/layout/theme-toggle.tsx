"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

type Theme = "dark" | "light";

/** Dark/light switch. The choice lives only in this browser (localStorage), nothing is saved on the server. */
export function ThemeToggle() {
  // <html data-theme> is the source of truth (set before paint by the root layout script)
  const theme = useSyncExternalStore<Theme>(
    (cb) => {
      window.addEventListener("th-theme-change", cb);
      return () => window.removeEventListener("th-theme-change", cb);
    },
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => "dark",
  );

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("th-theme", next);
    } catch {}
    // re-renders this toggle and tells canvas charts (which read colours on mount) to redraw
    window.dispatchEvent(new Event("th-theme-change"));
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={theme === "dark" ? "Přepnout na světlý vzhled" : "Přepnout na tmavý vzhled"}
      title={theme === "dark" ? "Světlý vzhled" : "Tmavý vzhled"}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
