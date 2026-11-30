import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isShareTokenFormat } from "./token";

export type ShareContext = {
  token: string;
  privacyZoneM: number;
  /** Service-role client. Shared pages use it only for reads. */
  supabase: ReturnType<typeof createAdminClient>;
  base: string;
};

/** Active share link for a token, or null when it does not exist or was revoked. */
export const resolveShare = cache(async (token: string): Promise<ShareContext | null> => {
  if (!isShareTokenFormat(token)) return null;
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("share_links")
    .select("token, privacy_zone_m, revoked_at")
    .eq("token", token)
    .maybeSingle();
  if (error || !data || data.revoked_at) return null;
  return { token, privacyZoneM: data.privacy_zone_m as number, supabase, base: `/s/${token}` };
});

/** Like resolveShare, but renders 404 for an unknown or revoked link. */
export async function requireShare(token: string): Promise<ShareContext> {
  const ctx = await resolveShare(token);
  if (!ctx) notFound();
  return ctx;
}
