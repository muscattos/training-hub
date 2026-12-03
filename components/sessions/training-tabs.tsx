import Link from "next/link";
import { cn } from "@/lib/utils";

/** Switch between the two halves of the "Trénink" section: sessions and the exercise library. */
export function TrainingTabs({ active }: { active: "sessions" | "exercises" }) {
  const tab = (key: typeof active, href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={cn(
        "rounded-full px-3.5 py-1 text-sm font-medium transition-colors",
        active === key ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav className="bg-muted inline-flex w-fit gap-0.5 rounded-full p-0.5" aria-label="Trénink">
      {tab("sessions", "/sessions", "Jednotky")}
      {tab("exercises", "/exercises", "Cviky")}
    </nav>
  );
}
