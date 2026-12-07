"use client";

import { ErrorView } from "@/components/layout/error-view";

/** A page of the app failed: the header and navigation stay, only the page shows the error. */
export default function OwnerError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}