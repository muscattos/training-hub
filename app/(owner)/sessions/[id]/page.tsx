import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, Pencil } from "lucide-react";
import { duplicateSession } from "@/app/(owner)/sessions/actions";
import { DeleteSessionButton } from "@/components/sessions/delete-button";
import { SessionView } from "@/components/sessions/session-view";
import { Button } from "@/components/ui/button";
import { loadSession } from "@/lib/sessions/db";
import { createClient } from "@/lib/supabase/server";

export default async function SessionPage({ params }: PageProps<"/sessions/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [session, { data: claims }] = await Promise.all([loadSession(supabase, id), supabase.auth.getClaims()]);
  if (!session) notFound();
  const own = session.owner_id === claims?.claims?.sub;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href="/sessions" className="text-muted-foreground text-sm">
        ← Jednotky
      </Link>
      <SessionView session={session} />
      <div className="flex flex-wrap gap-2">
        {own && (
          <Button asChild>
            <Link href={`/sessions/${session.id}/edit`}>
              <Pencil /> Upravit
            </Link>
          </Button>
        )}
        <form action={duplicateSession.bind(null, session.id)}>
          <Button type="submit" variant="outline">
            <Copy /> {own ? "Duplikovat" : "Kopírovat do mých"}
          </Button>
        </form>
        {own && <DeleteSessionButton id={session.id} />}
      </div>
      {own && <p className="text-muted-foreground text-xs">{session.visibility === "public" ? "Veřejná jednotka" : "Vidíš jen ty"}</p>}
    </div>
  );
}
