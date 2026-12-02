import { ProgramDocumentView } from "@/components/programs/program-document";
import { Card, CardContent } from "@/components/ui/card";
import { loadProgramDocument } from "@/lib/programs/document-db";
import { activeProgram } from "@/lib/programs/library-db";
import { requireShare } from "@/lib/share/resolve";

/** Read-only program document for the coach (active program, no training mode). */
export default async function SharedProgramPage({ params }: PageProps<"/s/[token]/program">) {
  const { token } = await params;
  const { supabase, base } = await requireShare(token);
  const program = await activeProgram(supabase).catch(() => null);
  const doc = program ? await loadProgramDocument(supabase, program.id).catch(() => null) : null;
  if (!doc)
    return (
      <Card>
        <CardContent className="text-sm">Zatím tu není žádný program.</CardContent>
      </Card>
    );
  return <ProgramDocumentView doc={doc} progressHref={`${base}/program/progress`} shared />;
}
