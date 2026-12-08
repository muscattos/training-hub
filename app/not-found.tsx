import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Unknown address or a deleted item (activity, session, program). */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="bg-card notch flex max-w-md flex-col items-center gap-3 rounded-lg border p-6 text-center">
        <span className="bg-muted text-muted-foreground rounded-md p-3">
          <Compass className="size-6" aria-hidden />
        </span>
        <h1 className="font-display text-xl font-semibold">Tohle tu není</h1>
        <p className="text-muted-foreground text-sm">Stránka neexistuje, nebo byl trénink či jednotka mezitím smazán.</p>
        <Button asChild>
          <Link href="/">Zpět na Dnes</Link>
        </Button>
      </div>
    </main>
  );
}