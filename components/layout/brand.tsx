import Link from "next/link";
import { TalonMark } from "@/components/layout/talon-mark";

/** Lockup: amber claw + condensed wordmark. */
export function Brand({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Talon – domů"
      className="group -m-1 flex items-center gap-2 rounded-sm p-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <TalonMark className="text-primary size-7 transition-transform duration-150 ease-out group-hover:-rotate-6" />
      <span translate="no" className="font-display text-[1.375rem] leading-none font-bold tracking-[0.14em] uppercase">Talon</span>
    </Link>
  );
}
