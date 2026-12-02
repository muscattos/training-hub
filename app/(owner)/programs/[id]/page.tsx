import { notFound } from "next/navigation";
import { ProgramDocumentView } from "@/components/programs/program-document";
import { loadProgramDocument } from "@/lib/programs/document-db";
import { createClient } from "@/lib/supabase/server";

export default async function ProgramPage({ params }: PageProps<"/programs/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const doc = await loadProgramDocument(supabase, decodeURIComponent(id));
  if (!doc) notFound();
  return <ProgramDocumentView doc={doc} />;
}
