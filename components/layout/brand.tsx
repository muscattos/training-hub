import Link from "next/link";
import { Activity } from "lucide-react";

/** App logo: lime pulse badge + name. */
export function Brand({ href }: { href: string }) {
  return (
    <Link href={href} className="group flex items-center gap-2 font-semibold tracking-tight">
      <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg shadow-[0_0_18px_var(--glow)] transition-transform group-hover:scale-105">
        <Activity className="size-4.5" strokeWidth={2.5} />
      </span>
      <span>
        Training<span className="text-primary">Hub</span>
      </span>
    </Link>
  );
}
