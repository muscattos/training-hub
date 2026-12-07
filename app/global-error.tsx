"use client";

import "./globals.css";
import { ErrorView } from "@/components/layout/error-view";

/** Last resort when even the root layout fails: own <html>, dark theme like the app. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="cs" data-theme="dark">
      <body className="bg-background text-foreground min-h-full p-4 font-sans antialiased">
        <ErrorView error={error} retry={retry} />
      </body>
    </html>
  );
}