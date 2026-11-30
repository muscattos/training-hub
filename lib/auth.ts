import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type OwnerCheck =
  | { status: "owner"; email: string | null }
  | { status: "not_owner"; email: string | null }
  | { status: "db_not_ready"; email: string | null; error: string };

/**
 * Data access gate for owner pages: verifies the session and asks the
 * database whether this user is the owner (same check that RLS uses).
 */
export async function getOwnerCheck(): Promise<OwnerCheck> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const email = typeof claims.email === "string" ? claims.email : null;
  const { data: isOwner, error } = await supabase.rpc("is_owner");

  if (error) return { status: "db_not_ready", email, error: error.message };
  return isOwner ? { status: "owner", email } : { status: "not_owner", email };
}
