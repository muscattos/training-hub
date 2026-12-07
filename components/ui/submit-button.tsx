"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Submit button for a plain server-action <form> (also inside server components): disabled with a
 * spinner while the action runs, so a slow save never looks like a dead click.
 */
export function SubmitButton({ children, pendingText, ...props }: ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" {...props} disabled={pending || props.disabled} aria-busy={pending}>
      {pending ? (
        <>
          <LoaderCircle className="animate-spin" /> {pendingText ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/** Small icon-only submit (delete buttons in lists): shows a spinner instead of the icon while pending. */
export function SubmitIcon({ children, className, ...props }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className} {...props}>
      {pending ? <LoaderCircle className="size-3.5 animate-spin" /> : children}
    </button>
  );
}
