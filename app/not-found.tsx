import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Unknown address or a deleted item (activity, session, program). */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="bg-card flex max-w-md flex-col items-center gap-3 rounded-2xl border p-6 text-center">
        <span className="bg-primary/15 text-primary rounded-full p-3">
          <Compass className="size-6" />
        </span>
        <h1 className="text-lg font-semibold">Tohle tu není</h1>
        <p className="text-muted-foreground text-sm">Stránka neexistuje, nebo byl trénink či jednotka mezitím smazán.</p>
        <Button asChild>
          <Link href="/">Zpět na Dnes</Link>
        </Button>
      </div>
    </main>
  );
}