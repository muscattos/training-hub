import { notFound } from "next/navigation";
import { ProgramDocumentView } from "@/components/programs/program-document";
import { loadProgramDocument } from "@/lib/programs/document-db";
import { createClient } from "@/lib/supabase/server";

export default async function ProgramPage({ params }: PageProps<"/programs/[id]">) {
  const { id } = await params;
  const programId = decodeURIComponent(id);
  const doc = await loadProgramDocument(await createClient(), programId);
  if (!doc) notFound();
  return <ProgramDocumentView doc={doc} progressHref={`/programs/${encodeURIComponent(programId)}/progress`} />;
}
