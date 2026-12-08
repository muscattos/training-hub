import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A flat band of the page: hairline rule, condensed heading, optional link on the right. Used for
 * secondary content so the page is not a stack of identical cards; cards stay for the focal block.
 */
export function Section({
  title,
  description,
  href,
  hrefLabel,
  children,
  className,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  href?: string;
  hrefLabel?: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("flex scroll-mt-20 flex-col gap-3 border-t pt-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="font-display text-lg leading-tight font-semibold">{title}</h2>
          {description && <p className="text-muted-foreground text-xs">{description}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="text-muted-foreground hover:text-foreground -my-2 -mr-1 flex min-h-10 shrink-0 items-center gap-0.5 px-1 text-sm transition-colors duration-150"
          >
            {hrefLabel}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
