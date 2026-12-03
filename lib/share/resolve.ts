import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { scopeToUser } from "@/lib/supabase/scoped";
import { displayName, nameFromMetadata } from "@/lib/auth";
import { isShareTokenFormat } from "./token";

export type ShareContext = {
  token: string;
  privacyZoneM: number;
  /** Whose data the link shows. */
  userId: string;
  /** Their name (labels their comments). */
  athleteName: string;
  /** Service-role client limited to that user's rows and to reads (see lib/supabase/scoped.ts). */
  supabase: ReturnType<typeof createAdminClient>;
  base: string;
};

/** Active share link for a token, or null when it does not exist or was revoked. */
export const resolveShare = cache(async (token: string): Promise<ShareContext | null> => {
  if (!isShareTokenFormat(token)) return null;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("share_links")
    .select("token, privacy_zone_m, revoked_at, user_id")
    .eq("token", token)
    .maybeSingle();
  if (error || !data || data.revoked_at || !data.user_id) return null;
  const userId = data.user_id as string;
  const { data: user } = await admin.auth.admin.getUserById(userId);
  return {
    token,
    privacyZoneM: data.privacy_zone_m as number,
    userId,
    athleteName: displayName({ name: nameFromMetadata(user?.user?.user_metadata) }),
    supabase: scopeToUser(admin, userId, { readOnly: true }),
    base: `/s/${token}`,
  };
});

/** Like resolveShare, but renders 404 for an unknown or revoked link. */
export async function requireShare(token: string): Promise<ShareContext> {
  const ctx = await resolveShare(token);
  if (!ctx) notFound();
  return ctx;
}
