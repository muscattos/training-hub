import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Access =
  | { status: "ok"; userId: string; email: string | null; name: string | null; isOwner: boolean }
  | { status: "db_not_ready"; email: string | null; error: string };

/**
 * Who is signed in. Every signed-in user is a member with their own data (RLS user_id = auth.uid()).
 * `isOwner` marks the app owner (public.app_owner): only the owner can use the Garmin sync and create invites.
 * Cached per request, so the layout and the page share one lookup.
 */
export const getAccess = cache(async (): Promise<Access> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const email = typeof claims.email === "string" ? claims.email : null;
  const name = nameFromMetadata(claims.user_metadata);
  const { data: isOwner, error } = await supabase.rpc("is_owner");

  if (error) return { status: "db_not_ready", email, error: error.message };
  return { status: "ok", userId: claims.sub, email, name, isOwner: Boolean(isOwner) };
});

/** For server actions: the signed-in member with a Supabase client, or null. */
export async function getMember() {
  const access = await getAccess();
  if (access.status !== "ok") return null;
  return { ...access, supabase: await createClient() };
}

/** display_name saved at sign-up (Auth user_metadata), or null. */
export function nameFromMetadata(meta: unknown): string | null {
  const v = (meta as Record<string, unknown> | null | undefined)?.display_name;
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Name shown in comments and to the coach. Never falls back to the e-mail (the coach must not see it). */
export function displayName(a: { name: string | null }): string {
  return a.name ?? "Sportovec";
}
