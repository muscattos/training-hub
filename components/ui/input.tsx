import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Inset field: a shade darker than the surface it sits on, so "type here" reads without heavy borders.
        "placeholder:text-muted-foreground/80 border-input bg-background/70 dark:bg-background/60 h-10 w-full min-w-0 rounded-md border px-3 py-1 text-base transition-[border-color,box-shadow] duration-150 outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 md:text-sm",
        "file:text-foreground file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-semibold",
        "focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
