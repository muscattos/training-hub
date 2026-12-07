"use client";

import { useParams } from "next/navigation";
import { ErrorView } from "@/components/layout/error-view";

/** The coach's read-only view failed to load a page. */
export default function SharedError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { token } = useParams<{ token: string }>();
  return <ErrorView error={error} retry={retry} homeHref={`/s/${token}`} />;
}